package assetdiscovery

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
)

// A provider may return more hits than the page size it was asked for. The query must still return at most limit records.
func TestProviderQueryTrimsRecordsToTheRequestedLimit(t *testing.T) {
	cases := []struct {
		name     string
		provider Provider
		body     string
	}{
		{
			name:     "hunter",
			provider: ProviderHunter,
			body: `{"code":200,"data":{"arr":[` +
				`{"url":"https://a.example.com/"},{"url":"https://b.example.com/"},` +
				`{"url":"https://c.example.com/"},{"url":"https://d.example.com/"},` +
				`{"url":"https://e.example.com/"}]}}`,
		},
		{
			name:     "fofa",
			provider: ProviderFofa,
			body: `{"error":false,"results":[` +
				`{"host":"https://a.example.com"},{"host":"https://b.example.com"},` +
				`{"host":"https://c.example.com"},{"host":"https://d.example.com"},` +
				`{"host":"https://e.example.com"}]}`,
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				_, _ = w.Write([]byte(tc.body))
			}))
			defer server.Close()

			base, err := url.Parse(server.URL)
			if err != nil {
				t.Fatal(err)
			}
			client := newProviderClient(tc.provider, base, "key")
			for limit, want := range map[int]int{2: 2, 10: 5} {
				records, err := client.query(context.Background(), "*.example.com", limit)
				if err != nil {
					t.Fatal(err)
				}
				if len(records) != want {
					t.Fatalf("%s limit %d returned %d records; want %d", tc.name, limit, len(records), want)
				}
			}
		})
	}
}
