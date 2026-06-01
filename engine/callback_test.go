package engine

import (
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCallback_Normalize_GeneratesID(t *testing.T) {
	t.Parallel()

	c := callback{}
	result, err := c.Normalize()
	require.NoError(t, err)
	assert.NotEmpty(t, result.ID, "should generate an ID when empty")

	// Verify generated ID is a valid UUID
	_, err = uuid.Parse(result.ID)
	assert.NoError(t, err, "generated ID should be valid UUID")
}

func TestCallback_Normalize_PreservesValidID(t *testing.T) {
	t.Parallel()

	id := uuid.New().String()
	c := callback{ID: id}
	result, err := c.Normalize()
	require.NoError(t, err)
	assert.Equal(t, id, result.ID, "should preserve existing valid ID")
}

func TestCallback_Normalize_InvalidID(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		id   string
	}{
		{name: "too short", id: "abc"},
		{name: "wrong format", id: "not-a-uuid-at-all-wrong-length!!!!!"},
		{name: "almost valid but wrong chars", id: "zzzzzzzz-zzzz-zzzz-zzzz-zzzzzzzzzzzz"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			c := callback{ID: tc.id}
			_, err := c.Normalize()
			assert.Error(t, err, "should reject invalid UUID")
		})
	}
}

func TestCallback_Normalize_PreservesFields(t *testing.T) {
	t.Parallel()

	cmID := uuid.New()
	c := callback{
		AlertID:         42,
		ServiceID:       "svc-123",
		ContactMethodID: cmID,
	}

	result, err := c.Normalize()
	require.NoError(t, err)
	assert.Equal(t, 42, result.AlertID)
	assert.Equal(t, "svc-123", result.ServiceID)
	assert.Equal(t, cmID, result.ContactMethodID)
}
