// This test is overlaid on the v0.10.0 daemon package only during CI.
// newFixture supplies simulated hardware. The handlers and the client are real.
package daemon

import (
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestVoltideClient(t *testing.T) {
	for _, item := range []struct {
		name string
		fw   firmware
		opts []fixtureOption
	}{
		{"legacy", firmwareLegacy, nil},
		{"tahoe", firmwareTahoe, nil},
		{"firmware", firmwareManaged, nil},
		{"native", firmwareGated, []fixtureOption{withNative(sliderNative(80, 85, 90, 95, 100))}},
		{"exact", firmwareGatedNoAdapter, []fixtureOption{withNative(exactNative())}},
	} {
		t.Run(item.name, func(t *testing.T) {
			// The real backend stores a gap. Its in-memory fake stores a fixed
			// lower limit, which cannot model lowering both thresholds together.
			f := newFixture(t, item.fw, append(item.opts, withCharge(72), withFileConfig())...)
			initial, err := os.ReadFile(os.Getenv("VOLTIDE_DEFAULTS"))
			if err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(f.path, initial, 0600); err != nil {
				t.Fatal(err)
			}
			if err := f.file.Load(); err != nil {
				t.Fatal(err)
			}
			dir, err := os.MkdirTemp("/tmp", "voltide-fixture-")
			if err != nil {
				t.Fatal(err)
			}
			defer os.Remove(dir)
			socket := filepath.Join(dir, "test.sock")
			listener, err := net.Listen("unix", socket)
			if err != nil {
				t.Fatal(err)
			}
			defer listener.Close()
			s := &http.Server{Handler: f.d.routes()}
			go func() { _ = s.Serve(listener) }()
			defer s.Close()

			cmd := exec.Command("node", os.Getenv("VOLTIDE_CLIENT"), socket, item.name)
			out, err := cmd.CombinedOutput()
			if err != nil {
				t.Fatalf("client failed: %v\n%s", err, out)
			}
			saved := f.reloadFile()
			if saved.ControlMagSafeLED() != "disabled" {
				t.Fatal("changed MagSafe indicator control")
			}
			if saved.UpperLimit() != 100 || saved.ChargeOnceTarget() != 0 || !saved.AdapterDisableUntil().IsZero() {
				t.Fatal("final configuration did not release the limit and temporary overrides")
			}
			t.Logf("%s", out)
		})
	}
}
