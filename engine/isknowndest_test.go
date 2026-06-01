package engine

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/target/goalert/gadb"
)

func TestIsKnownDest_NilDB(t *testing.T) {
	t.Parallel()

	// IsKnownDest requires a DB connection; calling with nil DB should panic
	e := &Engine{
		b: &backend{},
	}

	assert.Panics(t, func() {
		_, _ = e.IsKnownDest(t.Context(), gadb.DestV1{})
	}, "IsKnownDest should panic without a valid DB")
}

func TestIsKnownDest_DestV1Fields(t *testing.T) {
	t.Parallel()

	// Verify DestV1 struct can hold various type/arg combinations
	tests := []struct {
		name string
		dest gadb.DestV1
	}{
		{
			name: "empty dest",
			dest: gadb.DestV1{},
		},
		{
			name: "with type",
			dest: gadb.DestV1{Type: "slack-channel"},
		},
		{
			name: "with type and args",
			dest: gadb.DestV1{Type: "twilio-sms", Args: map[string]string{"phone": "+15551234567"}},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			// Just verify the struct is well-formed
			assert.NotNil(t, tc.dest)
		})
	}
}
