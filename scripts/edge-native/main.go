// The browser native host returns the current pairing token over browser-managed stdio.
package main

import (
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
)

func reply(input io.Reader, output io.Writer, caller, directory, manifestFile string) {
	var manifest struct {
		AllowedOrigins    []string `json:"allowed_origins"`
		AllowedExtensions []string `json:"allowed_extensions"`
	}
	data, err := os.ReadFile(filepath.Join(directory, manifestFile))
	if err != nil || json.Unmarshal(data, &manifest) != nil {
		return
	}
	allowed := false
	entries := manifest.AllowedOrigins
	if manifestFile == "firefox-host.json" {
		entries = manifest.AllowedExtensions
	}
	for _, entry := range entries {
		allowed = allowed || caller == entry
	}
	if !allowed {
		return
	}
	var size uint32
	if binary.Read(input, binary.LittleEndian, &size) != nil || size == 0 || size > 256 {
		return
	}
	frame := make([]byte, size)
	if _, err := io.ReadFull(input, frame); err != nil {
		return
	}
	var request struct{ Type string }
	if json.Unmarshal(frame, &request) != nil || request.Type != "getPairingToken" {
		return
	}
	var settings struct {
		Token   string `json:"integrationToken"`
		Enabled bool   `json:"browserIntegration"`
	}
	data, err = os.ReadFile(filepath.Join(directory, "..", "settings.json"))
	if err != nil || json.Unmarshal(data, &settings) != nil || !settings.Enabled {
		return
	}
	token, err := hex.DecodeString(settings.Token)
	if err != nil || len(token) != 32 {
		return
	}
	response, _ := json.Marshal(map[string]string{"token": settings.Token})
	if binary.Write(output, binary.LittleEndian, uint32(len(response))) == nil {
		_, _ = output.Write(response)
	}
}

func main() {
	if len(os.Args) < 2 {
		return
	}
	executable, err := os.Executable()
	if err == nil {
		directory := filepath.Dir(executable)
		if len(os.Args) >= 3 && filepath.Clean(os.Args[1]) == filepath.Join(directory, "firefox-host.json") {
			reply(os.Stdin, os.Stdout, os.Args[2], directory, "firefox-host.json")
		} else {
			reply(os.Stdin, os.Stdout, os.Args[1], directory, "host.json")
		}
	}
}
