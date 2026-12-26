// Command asset-discovery-mcp is the packaged asset-discovery MCP sidecar. It serves MCP over stdio. Start it
// with no arguments for candidate normalization, with --provider hunter|fofa for one provider query tool, or with --pool
// for the asset-pool tools, which call back into the Desktop Host and need XSEC_HOST_RPC_URL or
// XSEC_PLUGIN_HOST_RPC_ENDPOINT.
package main

import (
	"context"
	"fmt"
	"os"
	"strings"

	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/assetdiscovery"
	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/mcpsdk"
	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/pkg/hostsdk"
)

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}
}

func run(args []string) error {
	provider, err := assetdiscovery.ParseArgs(args)
	if err != nil {
		return err
	}
	var host *assetdiscovery.HostClient
	if provider == assetdiscovery.ProviderPool {
		endpoint := hostRPCEndpoint()
		if endpoint == "" {
			return fmt.Errorf("asset-discovery pool MCP requires %s or %s", hostsdk.EnvRPCURL, hostsdk.EnvLegacyRPCEndpoint)
		}
		if host, err = assetdiscovery.NewHostClient(endpoint); err != nil {
			return err
		}
	}
	fmt.Fprintf(os.Stderr, "asset_discovery_mcp.started provider=%s\n", provider.Name())
	return assetdiscovery.NewServer(provider, host).Run(context.Background(), &mcpsdk.StdioTransport{})
}

func hostRPCEndpoint() string {
	if value := strings.TrimSpace(os.Getenv(hostsdk.EnvRPCURL)); value != "" {
		return value
	}
	return strings.TrimSpace(os.Getenv(hostsdk.EnvLegacyRPCEndpoint))
}
