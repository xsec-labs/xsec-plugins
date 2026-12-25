package assetdiscovery

import (
	"errors"
	"fmt"
	"strings"
	"unicode"

	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/assets"
)

const (
	maxCandidates  = 500
	maxValueBytes  = 4 * 1024
	maxSourceBytes = 64
)

// candidateInput is one entry of asset_candidates_normalize. Pointer fields keep "absent" apart from "empty".
type candidateInput struct {
	Value     *string `json:"value"`
	AssetType *string `json:"type"`
	Source    *string `json:"source"`
}

// normalizedCandidate is NormalizedCandidate, camelCase on the wire.
type normalizedCandidate struct {
	Type            string  `json:"type"`
	RawValue        string  `json:"rawValue"`
	NormalizedValue string  `json:"normalizedValue"`
	Scheme          *string `json:"scheme"`
	Host            *string `json:"host"`
	Port            *int64  `json:"port"`
	PathPrefix      *string `json:"pathPrefix"`
	Source          *string `json:"source"`
}

// rejectedCandidate is RejectedCandidate: the input position, its raw value and why it was refused.
type rejectedCandidate struct {
	Index int    `json:"index"`
	Value string `json:"value"`
	Error string `json:"error"`
}

// normalizeResult is NormalizeResult; items and rejected are always arrays, never null.
type normalizeResult struct {
	Items    []normalizedCandidate `json:"items"`
	Rejected []rejectedCandidate   `json:"rejected"`
}

// normalizeCandidates mirrors normalize_candidates: an empty or oversized batch fails as a whole, while
// each bad entry is reported in rejected. Duplicates of an accepted value are dropped silently.
func normalizeCandidates(inputs []candidateInput) (normalizeResult, error) {
	if len(inputs) == 0 || len(inputs) > maxCandidates {
		return normalizeResult{}, fmt.Errorf("candidates must contain between 1 and %d items", maxCandidates)
	}
	return normalizeBatch(inputs), nil
}

// normalizeBatch normalizes a batch that already passed the size check. Provider results skip that check, so a
// provider query with no usable hits yields an empty result rather than a tool error.
func normalizeBatch(inputs []candidateInput) normalizeResult {
	seen := make(map[string]bool, len(inputs))
	result := normalizeResult{Items: []normalizedCandidate{}, Rejected: []rejectedCandidate{}}
	for index, input := range inputs {
		value := ""
		if input.Value != nil {
			value = *input.Value
		}
		candidate, err := normalizeCandidate(input)
		if err != nil {
			result.Rejected = append(result.Rejected, rejectedCandidate{Index: index, Value: value, Error: err.Error()})
			continue
		}
		if seen[candidate.NormalizedValue] {
			continue
		}
		seen[candidate.NormalizedValue] = true
		result.Items = append(result.Items, candidate)
	}
	return result
}

func normalizeCandidate(input candidateInput) (normalizedCandidate, error) {
	if input.Value == nil {
		return normalizedCandidate{}, errors.New("candidate value is required")
	}
	value := *input.Value
	if value == "" || len(value) > maxValueBytes {
		return normalizedCandidate{}, errors.New("candidate value must be non-empty and within the size limit")
	}
	source, err := normalizeSource(input.Source)
	if err != nil {
		return normalizedCandidate{}, err
	}
	asset, err := assets.NormalizeAsset(value, input.AssetType)
	if err != nil {
		return normalizedCandidate{}, fmt.Errorf("normalize candidate: %w", err)
	}
	return normalizedCandidate{
		Type:            asset.Type,
		RawValue:        asset.RawValue,
		NormalizedValue: asset.NormalizedValue,
		Scheme:          asset.Scheme,
		Host:            asset.Host,
		Port:            asset.Port,
		PathPrefix:      asset.PathPrefix,
		Source:          source,
	}, nil
}

func normalizeSource(value *string) (*string, error) {
	if value == nil {
		return nil, nil
	}
	trimmed := strings.TrimSpace(*value)
	if trimmed == "" {
		return nil, nil
	}
	if len(trimmed) > maxSourceBytes || strings.IndexFunc(trimmed, unicode.IsControl) >= 0 {
		return nil, errors.New("candidate source is invalid")
	}
	return &trimmed, nil
}

// providerCandidates turns raw provider records into candidate inputs (first non-empty of url, link, host,
// domain, ip) and normalizes them. Records without any of those fields are dropped before normalization.
func providerCandidates(provider string, records []any) normalizeResult {
	inputs := make([]candidateInput, 0, len(records))
	for _, record := range records {
		if input, ok := recordToCandidate(provider, record); ok {
			inputs = append(inputs, input)
		}
	}
	return normalizeBatch(inputs)
}

func recordToCandidate(provider string, record any) (candidateInput, bool) {
	object, ok := record.(map[string]any)
	if !ok {
		return candidateInput{}, false
	}
	for _, key := range []string{"url", "link", "host", "domain", "ip"} {
		text, ok := object[key].(string)
		if !ok {
			continue
		}
		value := strings.TrimSpace(text)
		if value == "" {
			continue
		}
		source := provider
		return candidateInput{Value: &value, Source: &source}, true
	}
	return candidateInput{}, false
}
