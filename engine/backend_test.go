package engine

import (
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
)

func TestBackend_FindOne_InvalidUUID(t *testing.T) {
	t.Parallel()

	b := &backend{}

	tests := []struct {
		name string
		id   string
	}{
		{name: "empty string", id: ""},
		{name: "too short", id: "abc"},
		{name: "invalid characters", id: "not-a-valid-uuid-string-at-all!!"},
		{name: "wrong length valid chars", id: "12345678-1234-1234-1234"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			_, err := b.FindOne(t.Context(), tc.id)
			assert.Error(t, err, "FindOne should reject invalid UUID")
		})
	}
}

func TestBackend_FindOne_ValidUUIDFormat(t *testing.T) {
	t.Parallel()

	// With a nil db/stmt, calling FindOne with a valid UUID will panic or
	// produce a nil-pointer error when trying to query. We verify the
	// validation layer passes for well-formed UUIDs by checking that the
	// error is NOT a validation error (it would be a runtime/nil error).
	b := &backend{}

	validID := uuid.New().String()

	assert.Panics(t, func() {
		_, _ = b.FindOne(t.Context(), validID)
	}, "FindOne should attempt DB query for valid UUID (panics without DB)")
}
