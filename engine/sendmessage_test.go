package engine

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/target/goalert/engine/message"
	"github.com/target/goalert/gadb"
	"github.com/target/goalert/notification"
)

func TestSendMessage_UnknownMessageType(t *testing.T) {
	t.Parallel()

	p := &Engine{
		cfg: &Config{},
		b:   &backend{},
	}

	msg := &message.Message{
		ID:   "00000000-0000-0000-0000-000000000001",
		Type: gadb.EnumOutgoingMessagesType("unknown-type"),
	}

	// sendMessage with an unknown type should return a permanent failure result
	res, err := p.sendMessage(t.Context(), msg)
	assert.NoError(t, err, "should not return error for unknown type")
	assert.NotNil(t, res, "should return a result")
	assert.Equal(t, notification.StateFailedPerm, res.Status.State, "should indicate permanent failure")
	assert.Equal(t, msg.ID, res.ID)
}

func TestSendMessage_AlertType_NilAlertStore(t *testing.T) {
	t.Parallel()

	p := &Engine{
		cfg: &Config{},
		b:   &backend{},
		a:   nil,
	}

	msg := &message.Message{
		ID:        "00000000-0000-0000-0000-000000000001",
		Type:      notification.MessageTypeAlert,
		ServiceID: "svc-1",
	}

	// Without an alert store, sendMessage should error when trying to look up service info
	_, err := p.sendMessage(t.Context(), msg)
	assert.Error(t, err, "should error without alert store")
}

func TestSendMessage_MessageBase(t *testing.T) {
	t.Parallel()

	// Verify Message.Base() returns expected fields
	msg := message.Message{
		ID: "00000000-0000-0000-0000-000000000001",
		Dest: gadb.DestV1{
			Type: "slack-channel",
			Args: map[string]string{"channel": "C12345"},
		},
	}

	base := msg.Base()
	assert.Equal(t, msg.ID, base.ID)
	assert.Equal(t, msg.Dest, base.Dest)
}
