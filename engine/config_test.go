package engine

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
)

func TestConfig_ZeroValue(t *testing.T) {
	t.Parallel()

	var cfg Config

	assert.Nil(t, cfg.AlertLogStore)
	assert.Nil(t, cfg.AlertStore)
	assert.Nil(t, cfg.ContactMethodStore)
	assert.Nil(t, cfg.NotificationManager)
	assert.Nil(t, cfg.UserStore)
	assert.Nil(t, cfg.NotificationStore)
	assert.Nil(t, cfg.NCStore)
	assert.Nil(t, cfg.OnCallStore)
	assert.Nil(t, cfg.ScheduleStore)
	assert.Nil(t, cfg.AuthLinkStore)
	assert.Nil(t, cfg.SlackStore)
	assert.Nil(t, cfg.DestRegistry)
	assert.Nil(t, cfg.River)
	assert.Nil(t, cfg.RiverDBSQL)
	assert.Nil(t, cfg.RiverWorkers)
	assert.Nil(t, cfg.ConfigSource)
	assert.Equal(t, 0, cfg.MaxMessages)
	assert.False(t, cfg.DisableCycle)
	assert.False(t, cfg.LogCycles)
	assert.Nil(t, cfg.Logger)
	assert.Equal(t, time.Duration(0), cfg.CycleTime)
}

func TestConfig_FieldAssignment(t *testing.T) {
	t.Parallel()

	cfg := Config{
		MaxMessages:  100,
		DisableCycle: true,
		LogCycles:    true,
		CycleTime:    10 * time.Second,
	}

	assert.Equal(t, 100, cfg.MaxMessages)
	assert.True(t, cfg.DisableCycle)
	assert.True(t, cfg.LogCycles)
	assert.Equal(t, 10*time.Second, cfg.CycleTime)
}
