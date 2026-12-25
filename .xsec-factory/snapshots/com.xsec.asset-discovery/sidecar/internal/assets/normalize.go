package assets

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"unicode"

	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/coreerr"
	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/whatwgurl"
)

// 这个文件是 crates/xsec-assets/src/normalize.rs 里被资产导入、发现池与采集器用到的那部分：
// normalize_asset、infer_type、normalize_host 以及它们依赖的校验函数。错误文字与 Rust 的 CoreError::validation
// 的 Display（"validation_error: <消息>"）逐字相同，因为导入预览把 e.to_string() 原样放进每一行。
//
// 与 Rust 的差别（都记在 go/docs/e06a/assets.md）：
//   - regex crate 的 \d 是 Unicode 十进制数字，Go 的是 ASCII，所以下面的表达式都写成 \p{Nd}，\s 写成 White_Space 的字符类；
//   - 各类“是不是空白”用 Unicode White_Space（char::is_whitespace），不是 Go 的 \s；
//   - to_lowercase 只复刻了对结果有影响的 U+0130（Rust 展开成 i + 组合点，Go 的简单映射给 i）；
//     最后一个 sigma 的上下文规则两种结果都不是 ASCII，被后面的 ASCII 校验一并拒绝，所以不复刻。

// NormalizedAsset 对应 NormalizedAsset。可选字段是指针，JSON 里为 null。
type NormalizedAsset struct {
	Type            string  `json:"type"`
	RawValue        string  `json:"raw_value"`
	NormalizedValue string  `json:"normalized_value"`
	Scheme          *string `json:"scheme"`
	Host            *string `json:"host"`
	Port            *int64  `json:"port"`
	PathPrefix      *string `json:"path_prefix"`
}

// whiteSpaceClass 是 Unicode White_Space 属性的字符类内容（Go 的 regexp 不支持二元属性）。
const whiteSpaceClass = `\x{9}-\x{d}\x{20}\x{85}\x{a0}\x{1680}\x{2000}-\x{200a}\x{2028}\x{2029}\x{202f}\x{205f}\x{3000}`

const octet = `(25[0-5]|2[0-4]\p{Nd}|1\p{Nd}\p{Nd}|[1-9]?\p{Nd})`

var (
	ipv4Re     = regexp.MustCompile(`^` + octet + `(\.` + octet + `){3}$`)
	cidr4Re    = regexp.MustCompile(`^` + octet + `(\.` + octet + `){3}/(3[0-2]|[12]?\p{Nd})$`)
	cidr6Re    = regexp.MustCompile(`^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))/(12[0-8]|1[01]\p{Nd}|[1-9]?\p{Nd})$`)
	hostPortRe = regexp.MustCompile(`^(\[[^\[\]]+\]|[^:/` + whiteSpaceClass + `]+):([0-9]+)$`)
	schemeRe   = regexp.MustCompile(`^[a-z][a-z0-9+.-]*:`)
	domainRe   = regexp.MustCompile(`^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$`)
	hostnameRe = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]*[a-z0-9])?$`)
)

// isSpace 同 char::is_whitespace（Unicode White_Space）。
func isSpace(r rune) bool { return unicode.Is(unicode.White_Space, r) }

// trim 同 str::trim。
func trim(s string) string { return strings.TrimFunc(s, isSpace) }

func hasSpace(s string) bool { return strings.IndexFunc(s, isSpace) >= 0 }

// rustLower 同 str::to_lowercase，见文件头注释。
func rustLower(s string) string {
	ascii := true
	for i := 0; i < len(s); i++ {
		if s[i] >= 0x80 {
			ascii = false
			break
		}
	}
	if ascii {
		return strings.ToLower(s)
	}
	var b strings.Builder
	for _, r := range s {
		if r == 0x130 {
			b.WriteString("i̇")
			continue
		}
		b.WriteRune(unicode.ToLower(r))
	}
	return b.String()
}

// NormalizeHost 同 normalize_host。
func NormalizeHost(host string) string {
	host = trim(host)
	if inner, ok := strings.CutPrefix(host, "["); ok {
		if inner, ok := strings.CutSuffix(inner, "]"); ok && strings.Contains(inner, ":") {
			host = inner
		}
	}
	return strings.TrimRight(rustLower(host), ".")
}

// IsValidIPv4 同 is_valid_ipv4。
func IsValidIPv4(v string) bool { return ipv4Re.MatchString(trim(v)) }

// IsValidIPv6 同 is_valid_ipv6：Rust 标准库的 Ipv6Addr 解析。
func IsValidIPv6(v string) bool { return isRustIPv6(trim(v)) }

// IsValidCIDR 同 is_valid_cidr。
func IsValidCIDR(v string) bool {
	v = trim(v)
	return cidr4Re.MatchString(v) || cidr6Re.MatchString(v)
}

// IsValidIP 同 is_valid_ip。
func IsValidIP(v string) bool { return IsValidIPv4(v) || IsValidIPv6(v) }

func isIPv4LikeDottedQuad(v string) bool {
	count := 0
	for _, seg := range strings.Split(trim(v), ".") {
		count++
		if count > 4 || seg == "" {
			return false
		}
		for i := 0; i < len(seg); i++ {
			if seg[i] < '0' || seg[i] > '9' {
				return false
			}
		}
	}
	return count == 4
}

func defaultPort(scheme string) *int64 {
	var p int64
	switch scheme {
	case "http":
		p = 80
	case "https":
		p = 443
	case "ftp":
		p = 21
	default:
		return nil
	}
	return &p
}

type hostPort struct {
	host string
	port uint16
}

func isValidDomainOrHostname(value string) bool {
	host := NormalizeHost(value)
	if host == "" || strings.Contains(host, "/") || strings.Contains(host, ":") || hasSpace(host) {
		return false
	}
	return (domainRe.MatchString(host) && strings.Contains(host, ".")) || hostnameRe.MatchString(host)
}

func parseHostPort(value string) (*hostPort, error) {
	m := hostPortRe.FindStringSubmatch(value)
	if m == nil {
		return nil, nil
	}
	rawHost := m[1]
	host, bracketed := rawHost, false
	if strings.HasPrefix(rawHost, "[") {
		// "[:80" 也能匹配第一个分支之外的 [^:/\s]+，此时没有右括号，Rust 报同一句话。
		inner, ok := strings.CutSuffix(rawHost[1:], "]")
		if !ok {
			return nil, coreerr.ValidationError("invalid host:port")
		}
		host, bracketed = inner, true
	}
	if isIPv4LikeDottedQuad(host) && !IsValidIPv4(host) {
		return nil, coreerr.ValidationError("invalid IPv4 address")
	}
	if bracketed {
		if !IsValidIPv6(host) {
			return nil, coreerr.ValidationError("invalid host:port")
		}
	} else if !IsValidIP(host) && !isValidDomainOrHostname(host) {
		return nil, coreerr.ValidationError("invalid host:port")
	}
	port, err := strconv.ParseUint(m[2], 10, 32)
	if err != nil || port > 0xffff {
		return nil, coreerr.ValidationError("invalid host:port")
	}
	return &hostPort{host: host, port: uint16(port)}, nil
}

func formatAuthorityHost(host string) string {
	if strings.Contains(host, ":") {
		return "[" + host + "]"
	}
	return host
}

func rejectInternalWhitespace(value string) error {
	if hasSpace(value) {
		return coreerr.ValidationError("asset value must not contain whitespace")
	}
	return nil
}

// InferType 同 infer_type。
func InferType(value string) (string, error) {
	v := trim(value)
	if v == "" {
		return "", coreerr.ValidationError("empty asset value")
	}
	if err := rejectInternalWhitespace(v); err != nil {
		return "", err
	}
	if IsValidCIDR(v) {
		return "cidr", nil
	}
	if IsValidIPv4(v) {
		return "ipv4", nil
	}
	if isIPv4LikeDottedQuad(v) {
		return "", coreerr.ValidationError("invalid IPv4 address")
	}
	if IsValidIPv6(v) {
		return "ipv6", nil
	}
	if strings.HasPrefix(v, "http://") || strings.HasPrefix(v, "https://") || strings.HasPrefix(v, "//") {
		return "url", nil
	}
	// host:port 先于通用的协议判断，所以 "example.com:8080" 是 host_port 而不是 url。
	hp, err := parseHostPort(v)
	if err != nil {
		return "", err
	}
	if hp != nil {
		return "host_port", nil
	}
	if schemeRe.MatchString(v) && !strings.HasPrefix(v, "http") {
		return "url", nil
	}
	lower := strings.TrimRight(rustLower(v), ".")
	if domainRe.MatchString(lower) && strings.Contains(lower, ".") {
		return "domain", nil
	}
	if hostnameRe.MatchString(lower) {
		return "hostname", nil
	}
	return "", coreerr.ValidationError(fmt.Sprintf("cannot infer asset type for \"%s\"", v))
}

// NormalizeAsset 同 normalize_asset。explicitType 为 nil 表示推断；非 nil 但为空串时按“未知类型”处理，
// 和 Rust 的 Some("") 一致（CSV 里 type 列留空会走到这里）。
func NormalizeAsset(value string, explicitType *string) (NormalizedAsset, error) {
	raw := trim(value)
	if raw == "" {
		return NormalizedAsset{}, coreerr.ValidationError("empty asset value")
	}
	if err := rejectInternalWhitespace(raw); err != nil {
		return NormalizedAsset{}, err
	}
	if isIPv4LikeDottedQuad(raw) && !IsValidIPv4(raw) {
		return NormalizedAsset{}, coreerr.ValidationError("invalid IPv4 address")
	}
	hp, err := parseHostPort(raw)
	if err != nil {
		return NormalizedAsset{}, err
	}
	var ty string
	if explicitType != nil {
		ty = *explicitType
	} else if ty, err = InferType(raw); err != nil {
		return NormalizedAsset{}, err
	}

	var (
		scheme, host, pathPrefix *string
		port                     *int64
		normalized               string
	)
	str := func(s string) *string { return &s }
	switch ty {
	case "domain", "hostname":
		h := NormalizeHost(raw)
		if !isValidDomainOrHostname(h) {
			return NormalizedAsset{}, coreerr.ValidationError("invalid hostname")
		}
		host, normalized = str(h), h
	case "ipv4", "ipv6":
		valid := false
		if ty == "ipv4" {
			valid = IsValidIPv4(raw)
		} else {
			valid = IsValidIPv6(raw)
		}
		if !valid {
			return NormalizedAsset{}, coreerr.ValidationError("invalid IP address")
		}
		h := rustLower(trim(raw))
		host, normalized = str(h), h
	case "cidr":
		if !IsValidCIDR(raw) {
			return NormalizedAsset{}, coreerr.ValidationError("invalid CIDR")
		}
		n := rustLower(trim(raw))
		first, _, _ := strings.Cut(n, "/")
		host, normalized = str(first), n
	case "host_port":
		if hp == nil {
			return NormalizedAsset{}, coreerr.ValidationError("invalid host:port")
		}
		h := NormalizeHost(hp.host)
		p := int64(hp.port)
		host, port = str(h), &p
		normalized = fmt.Sprintf("%s:%d", formatAuthorityHost(h), hp.port)
	case "url", "api_base_url", "web_application":
		s := raw
		if strings.HasPrefix(s, "//") {
			s = "http:" + s
		}
		parsed, err := whatwgurl.Parse(s)
		if err != nil {
			return NormalizedAsset{}, coreerr.ValidationError("invalid URL")
		}
		parsedHost, ok := parsed.Host()
		if !ok {
			return NormalizedAsset{}, coreerr.ValidationError("invalid URL")
		}
		h := NormalizeHost(parsedHost)
		if isIPv4LikeDottedQuad(h) && !IsValidIPv4(h) {
			return NormalizedAsset{}, coreerr.ValidationError("invalid IPv4 address")
		}
		if !IsValidIP(h) && !isValidDomainOrHostname(h) {
			return NormalizedAsset{}, coreerr.ValidationError("invalid URL")
		}
		scheme = str(parsed.Scheme)
		host = str(h)
		if p, ok := parsed.Port(); ok {
			v := int64(p)
			port = &v
		}
		dp := defaultPort(parsed.Scheme)
		if port == nil {
			port = dp
		}
		path := strings.TrimRight(parsed.Path(), "/")
		if path == "" {
			path = "/"
		}
		if path != "/" {
			pathPrefix = str(path)
		}
		suffix := ""
		if port != nil && (dp == nil || *port != *dp) {
			suffix = ":" + strconv.FormatInt(*port, 10)
		}
		normalized = parsed.Scheme + "://" + formatAuthorityHost(h) + suffix + path
	default:
		return NormalizedAsset{}, coreerr.ValidationError(fmt.Sprintf("unknown asset type \"%s\"", ty))
	}
	return NormalizedAsset{
		Type: ty, RawValue: raw, NormalizedValue: normalized,
		Scheme: scheme, Host: host, Port: port, PathPrefix: pathPrefix,
	}, nil
}
