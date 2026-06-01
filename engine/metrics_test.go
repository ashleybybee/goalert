package engine

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestMetricCycleTotal_Registered(t *testing.T) {
	t.Parallel()

	assert.NotNil(t, metricCycleTotal, "metricCycleTotal should be registered")
}

func TestMetricModuleDuration_Registered(t *testing.T) {
	t.Parallel()

	assert.NotNil(t, metricModuleDuration, "metricModuleDuration should be registered")
}

func TestMetricModuleDuration_WithLabelValues(t *testing.T) {
	t.Parallel()

	// Verify the histogram can be observed with various module names
	modules := []string{"Engine", "Engine.Message", "rotation", "schedule", "escalation"}
	for _, m := range modules {
		observer := metricModuleDuration.WithLabelValues(m)
		assert.NotNil(t, observer, "should create observer for module %q", m)
	}
}

func TestMetricCycleTotal_Inc(t *testing.T) {
	t.Parallel()

	// Verify Inc does not panic
	assert.NotPanics(t, func() {
		metricCycleTotal.Inc()
	})
}

func TestMetricModuleDuration_Observe(t *testing.T) {
	t.Parallel()

	// Verify Observe does not panic with various durations
	assert.NotPanics(t, func() {
		metricModuleDuration.WithLabelValues("test-module").Observe(0.001)
		metricModuleDuration.WithLabelValues("test-module").Observe(1.5)
		metricModuleDuration.WithLabelValues("test-module").Observe(30.0)
	})
}
