package assetdiscovery

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/assets"
)

const (
	hunterKeyEnv  = "XSEC_ASSET_HUNTER_API_KEY"
	hunterURLEnv  = "XSEC_ASSET_HUNTER_API_BASE_URL"
	fofaKeyEnv    = "XSEC_ASSET_FOFA_API_KEY"
	fofaURLEnv    = "XSEC_ASSET_FOFA_API_BASE_URL"
	maxScopeBytes = 512
	maxRecords    = 100
	defaultLimit  = 50
	userAgent     = "xsec-asset-discovery-mcp/1"
	// providerRequestTimeout bounds one provider search, so a hung provider cannot block a tool call indefinitely.
	providerRequestTimeout = 60 * time.Second
	// maxProviderResponseBytes bounds a provider response body before it is decoded.
	maxProviderResponseBytes = 16 << 20
)

// providerClient talks to one provider API over HTTPS. Redirects may only stay on the declared origin, so
// the API key is never sent to a host the operator did not configure.
type providerClient struct {
	kind    Provider
	baseURL *url.URL
	apiKey  string
	client  *http.Client
}

// providerFromEnvironment reads the key and base URL for kind from the process environment.
func providerFromEnvironment(kind Provider) (*providerClient, error) {
	keyName, urlName := hunterKeyEnv, hunterURLEnv
	if kind == ProviderFofa {
		keyName, urlName = fofaKeyEnv, fofaURLEnv
	}
	apiKey, err := requiredEnv(keyName)
	if err != nil {
		return nil, err
	}
	rawBase, err := requiredEnv(urlName)
	if err != nil {
		return nil, err
	}
	base, err := url.Parse(rawBase)
	if err != nil {
		return nil, errors.New("invalid provider API base URL")
	}
	if base.Scheme != "https" || base.Host == "" {
		return nil, errors.New("provider API base URL must use HTTPS")
	}
	return newProviderClient(kind, base, apiKey), nil
}

func newProviderClient(kind Provider, base *url.URL, apiKey string) *providerClient {
	origin := originOf(base)
	return &providerClient{
		kind:    kind,
		baseURL: base,
		apiKey:  apiKey,
		client: &http.Client{Timeout: providerRequestTimeout,
			CheckRedirect: func(req *http.Request, _ []*http.Request) error {
				if originOf(req.URL) == origin {
					return nil
				}
				return errors.New("provider redirect crosses its declared origin")
			},
		},
	}
}

// query runs one provider search and returns the raw records of its response.
func (c *providerClient) query(ctx context.Context, scope string, limit int) ([]any, error) {
	// The caller validates limit to 1..100. A negative value would panic in the slice below, so it is refused here.
	if limit < 0 {
		return nil, errors.New("provider query limit must not be negative")
	}
	query, err := providerQuery(c.kind, scope)
	if err != nil {
		return nil, err
	}
	var response any
	switch c.kind {
	case ProviderHunter:
		response, err = c.getJSON(ctx, c.hunterURL(query, limit))
	case ProviderFofa:
		response, err = c.getJSON(ctx, c.fofaURL(query, limit))
	default:
		err = fmt.Errorf("unknown provider %q", c.kind)
	}
	if err != nil {
		return nil, err
	}
	records, err := providerRecords(c.kind, response)
	if err != nil {
		return nil, err
	}
	// A provider can return more hits than the page size it was asked for, so the result is bounded here.
	if len(records) > limit {
		records = records[:limit]
	}
	return records, nil
}

func (c *providerClient) hunterURL(query string, limit int) string {
	u := *c.baseURL
	u.RawQuery = appendForm(u.RawQuery,
		"api-key", c.apiKey,
		"search", base64.URLEncoding.EncodeToString([]byte(query)),
		"page", "1",
		"page_size", strconv.Itoa(limit),
		"is_web", "3",
		"fields", "url,domain,ip,port,protocol,web.title",
	)
	return u.String()
}

func (c *providerClient) fofaURL(query string, limit int) string {
	u := *c.baseURL
	u.RawPath = ""
	u.Path = strings.TrimRight(u.Path, "/") + "/api/v1/search/all"
	u.RawQuery = appendForm(u.RawQuery,
		"key", c.apiKey,
		"qbase64", base64.StdEncoding.EncodeToString([]byte(query)),
		"fields", "host,ip,port,protocol,domain,link,title,status_code",
		"size", strconv.Itoa(limit),
		"page", "1",
	)
	return u.String()
}

// appendForm appends key/value pairs in the given order, form-encoded, after any query the base URL carries.
func appendForm(existing string, pairs ...string) string {
	parts := make([]string, 0, len(pairs)/2+1)
	if existing != "" {
		parts = append(parts, existing)
	}
	for i := 0; i+1 < len(pairs); i += 2 {
		parts = append(parts, url.QueryEscape(pairs[i])+"="+url.QueryEscape(pairs[i+1]))
	}
	return strings.Join(parts, "&")
}

func (c *providerClient) getJSON(ctx context.Context, target string) (any, error) {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return nil, errors.New("asset provider request failed")
	}
	request.Header.Set("Accept", "application/json")
	request.Header.Set("User-Agent", userAgent)
	response, err := c.client.Do(request)
	if err != nil {
		return nil, errors.New("asset provider request failed")
	}
	defer response.Body.Close()
	if response.StatusCode < 200 || response.StatusCode > 299 {
		return nil, fmt.Errorf("asset provider returned HTTP %s", response.Status)
	}
	body, err := io.ReadAll(io.LimitReader(response.Body, maxProviderResponseBytes+1))
	if err != nil {
		return nil, errors.New("asset provider returned invalid JSON")
	}
	if len(body) > maxProviderResponseBytes {
		return nil, errors.New("asset provider response exceeds its size limit")
	}
	var decoded any
	if err := json.Unmarshal(body, &decoded); err != nil {
		return nil, errors.New("asset provider returned invalid JSON")
	}
	return decoded, nil
}

// providerQuery builds the provider's query language expression for one scope. Only a host, a *.domain
// wildcard, or an IP is accepted; CIDR ranges are rejected.
func providerQuery(kind Provider, scope string) (string, error) {
	if scope == "" || len(scope) > maxScopeBytes {
		return "", errors.New("scope must be non-empty and within the size limit")
	}
	wildcard := false
	raw := scope
	if strings.HasPrefix(scope, "*.") {
		wildcard = true
		raw = scope[len("*."):]
	}
	asset, err := assets.NormalizeAsset(raw, nil)
	if err != nil {
		return "", errors.New("scope is not an asset host")
	}
	if asset.Host == nil {
		return "", errors.New("scope does not contain a host")
	}
	if asset.Type == "cidr" {
		return "", errors.New("provider query does not accept CIDR scopes")
	}
	field := "host"
	switch {
	case kind == ProviderHunter && wildcard:
		field = "domain.suffix"
	case kind == ProviderHunter:
		field = "domain"
	case wildcard:
		field = "domain"
	}
	return fmt.Sprintf(`%s="%s"`, field, escapeQueryValue(*asset.Host)), nil
}

func escapeQueryValue(value string) string {
	return strings.NewReplacer(`\`, `\\`, `"`, `\"`).Replace(value)
}

// providerRecords extracts the record list from a provider response, or reports why the shape is wrong.
func providerRecords(kind Provider, response any) ([]any, error) {
	object, _ := response.(map[string]any)
	if rejected, ok := object["error"].(bool); ok && rejected {
		return nil, fmt.Errorf("%s provider rejected the query", kind)
	}
	var records []any
	var ok bool
	switch kind {
	case ProviderHunter:
		records, ok = hunterRecords(object)
	case ProviderFofa:
		records, ok = fofaRecords(object)
	}
	if !ok {
		return nil, fmt.Errorf("%s provider returned an invalid result shape", kind)
	}
	return records, nil
}

func hunterRecords(response map[string]any) ([]any, bool) {
	data, ok := response["data"]
	if !ok {
		return nil, false
	}
	if items, ok := data.([]any); ok {
		return items, true
	}
	object, ok := data.(map[string]any)
	if !ok {
		return nil, false
	}
	for _, key := range []string{"arr", "list", "data", "items", "results"} {
		if items, ok := object[key].([]any); ok {
			return items, true
		}
	}
	return nil, false
}

func fofaRecords(response map[string]any) ([]any, bool) {
	items, ok := response["results"].([]any)
	if !ok {
		return nil, false
	}
	records := make([]any, 0, len(items))
	for _, item := range items {
		if _, ok := item.(map[string]any); ok {
			records = append(records, item)
		}
	}
	return records, true
}

// queryLimit applies the default and the 1..100 range shared by both provider tools.
func queryLimit(limit *int) (int, error) {
	value := defaultLimit
	if limit != nil {
		value = *limit
	}
	if value <= 0 || value > maxRecords {
		return 0, fmt.Errorf("limit must be between 1 and %d", maxRecords)
	}
	return value, nil
}

func requiredEnv(name string) (string, error) {
	value := os.Getenv(name)
	if strings.TrimSpace(value) == "" {
		return "", fmt.Errorf("required credential or provider setting is unavailable: %s", name)
	}
	return value, nil
}

// originOf renders scheme://host[:port] with the default port dropped, as the URL origin serializes.
func originOf(u *url.URL) string {
	host := strings.ToLower(u.Hostname())
	if strings.Contains(host, ":") {
		host = "[" + host + "]"
	}
	port := u.Port()
	if port != "" && !(u.Scheme == "https" && port == "443") && !(u.Scheme == "http" && port == "80") {
		host = host + ":" + port
	}
	return strings.ToLower(u.Scheme) + "://" + host
}
