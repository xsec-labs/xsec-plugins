package assetdiscovery

import (
	"encoding/json"
	"strings"

	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/mcpsdk"
)

const normalizeSchema = `{
  "type": "object", "additionalProperties": false,
  "required": ["candidates"],
  "properties": {
    "candidates": {
      "type": "array", "minItems": 1, "maxItems": 500,
      "items": {
        "type": "object", "additionalProperties": false,
        "required": ["value"],
        "properties": {
          "value": {"type": "string", "maxLength": 4096},
          "type": {"type": "string", "maxLength": 32},
          "source": {"type": "string", "maxLength": 64}
        }
      }
    }
  }
}`

const providerQuerySchema = `{
  "type": "object", "additionalProperties": false,
  "required": ["scope"],
  "properties": {
    "scope": {"type": "string", "minLength": 1, "maxLength": 512},
    "limit": {"type": "integer", "minimum": 1, "maximum": 100}
  }
}`

// toolDescriptors lists the tools a process started for provider exposes, with the schemas the Rust sidecar
// published.
func toolDescriptors(provider Provider) []*mcpsdk.Tool {
	switch provider {
	case ProviderPool:
		return poolDescriptors()
	case ProviderHunter:
		return []*mcpsdk.Tool{tool("asset_hunter_query",
			"Query one authorized Hunter network scope and return normalized candidate assets.",
			providerQuerySchema)}
	case ProviderFofa:
		return []*mcpsdk.Tool{tool("asset_fofa_query",
			"Query one authorized FOFA network scope and return normalized candidate assets.",
			providerQuerySchema)}
	default:
		return []*mcpsdk.Tool{tool("asset_candidates_normalize",
			"Normalize and deduplicate candidate assets without importing them into XSec.",
			normalizeSchema)}
	}
}

func tool(name, description, schema string) *mcpsdk.Tool {
	return &mcpsdk.Tool{Name: name, Description: description, InputSchema: json.RawMessage(schema)}
}

func toLowerTrim(value string) string {
	return strings.ToLower(strings.TrimSpace(value))
}
