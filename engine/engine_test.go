package engine

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
)

func TestEngine_Shutdown_Nil(t *testing.T) {
	t.Parallel()

	var p *Engine
	err := p.Shutdown(context.Background())
	assert.NoError(t, err, "Shutdown on nil engine should not error")
}

func TestRecoverPanic_NilErr(t *testing.T) {
	t.Parallel()

	// recoverPanic should be a no-op when there is no panic
	assert.NotPanics(t, func() {
		defer recoverPanic(context.Background(), "test")
	})
}

func TestRecoverPanic_WithError(t *testing.T) {
	t.Parallel()

	// recoverPanic should catch panics and not re-panic
	assert.NotPanics(t, func() {
		defer recoverPanic(context.Background(), "test")
		panic("test panic")
	})
}

func TestRecoverPanic_WithNonError(t *testing.T) {
	t.Parallel()

	// recoverPanic should catch non-error panics too
	assert.NotPanics(t, func() {
		defer recoverPanic(context.Background(), "test")
		panic(42)
	})
}

func TestMonitorCycle_CancelImmediately(t *testing.T) {
	t.Parallel()

	// monitorCycle returns a cancel func; canceling immediately should not panic
	ctx := context.Background()
	cancel := monitorCycle(ctx, time.Now())
	assert.NotPanics(t, func() {
		cancel()
	})
}

func TestCycleMonitor_NextCycleID(t *testing.T) {
	t.Parallel()

	cm := newCycleMonitor()
	id := cm.NextCycleID()
	assert.NotEqual(t, uuid.Nil, id, "NextCycleID should return a non-nil UUID")
}

func TestCycleMonitor_NextCycleID_Nil(t *testing.T) {
	t.Parallel()

	var cm *cycleMonitor
	id := cm.NextCycleID()
	assert.Equal(t, uuid.Nil, id, "NextCycleID on nil monitor should return Nil UUID")
}

func TestCycleMonitor_WaitCycleID_NilMonitor(t *testing.T) {
	t.Parallel()

	var cm *cycleMonitor
	err := cm.WaitCycleID(context.Background(), uuid.New())
	assert.Error(t, err, "WaitCycleID on nil monitor should error")
	assert.Contains(t, err.Error(), "engine is disabled")
}

func TestCycleMonitor_WaitCycleID_UnknownID(t *testing.T) {
	t.Parallel()

	cm := newCycleMonitor()
	err := cm.WaitCycleID(context.Background(), uuid.New())
	assert.Error(t, err, "WaitCycleID with unknown ID should error")
	assert.Contains(t, err.Error(), "unknown cycle ID")
}

func TestCycleMonitor_WaitCycleID_CompletedCycle(t *testing.T) {
	t.Parallel()

	cm := newCycleMonitor()
	id := cm.NextCycleID()

	// Start and finish the cycle
	finish := cm.startNextCycle()
	finish()

	err := cm.WaitCycleID(context.Background(), id)
	assert.NoError(t, err, "WaitCycleID for completed cycle should not error")
}

func TestCycleMonitor_WaitCycleID_ContextCanceled(t *testing.T) {
	t.Parallel()

	cm := newCycleMonitor()
	id := cm.NextCycleID()

	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	err := cm.WaitCycleID(ctx, id)
	assert.ErrorIs(t, err, context.Canceled)
}

func TestCycleMonitor_StartNextCycle_AdvancesID(t *testing.T) {
	t.Parallel()

	cm := newCycleMonitor()
	id1 := cm.NextCycleID()

	finish := cm.startNextCycle()
	id2 := cm.NextCycleID()

	assert.NotEqual(t, id1, id2, "NextCycleID should change after startNextCycle")
	finish()
}
