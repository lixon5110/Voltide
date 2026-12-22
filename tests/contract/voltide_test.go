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
			f := newFixture(t, item.fw, append(item.opts, withCharge(72))...)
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
			t.Logf("%s", out)
		})
	}
}
