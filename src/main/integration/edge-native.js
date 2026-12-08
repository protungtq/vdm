'use strict';

const fs = require('fs/promises');
const path = require('path');
const { promisify } = require('util');
const execFile = promisify(require('child_process').execFile);

const HOST_NAME = 'org.vuivui.vdm';
const STORE_ORIGIN = 'chrome-extension://bpbnhlilbknddmdnagoneogpimlonpep/';
const FIREFOX_ADDON_ID = 'vdm@vuivui.org';
const TEST_ORIGIN = 'chrome-extension://dkjdefoooidmkpekcnlllfichlmokncd/';

async function registerBrowserHosts(userData, resources, allowUnpacked) {
  const directory = path.join(userData, 'edge-native');
  await fs.mkdir(directory, { recursive: true });
  const executable = path.join(directory, 'vdm-edge-host.exe');
  const source = path.join(resources, 'edge-native', 'vdm-edge-host.exe');
  const binary = await fs.readFile(source);
  const current = await fs.readFile(executable).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (!current || !binary.equals(current)) {
    const staged = path.join(directory, 'vdm-edge-host.new');
    await fs.writeFile(staged, binary);
    await fs.rename(staged, executable);
  }
  const host = {
    name: HOST_NAME,
    description: 'VN Download Manager browser pairing',
    path: executable,
    type: 'stdio',
  };
  const registrations = [
    ['Microsoft\\Edge', 'host.json', {
      allowed_origins: allowUnpacked ? [STORE_ORIGIN, TEST_ORIGIN] : [STORE_ORIGIN],
    }],
    ['Mozilla', 'firefox-host.json', { allowed_extensions: [FIREFOX_ADDON_ID] }],
  ];
  const results = await Promise.allSettled(registrations.map(async ([browser, filename, allowed]) => {
    const manifest = path.join(directory, filename);
    const stagedManifest = manifest + '.new';
    await fs.writeFile(stagedManifest, JSON.stringify({ ...host, ...allowed }));
    await fs.rename(stagedManifest, manifest);
    await execFile('reg.exe', [
      'add', `HKCU\\SOFTWARE\\${browser}\\NativeMessagingHosts\\${HOST_NAME}`,
      '/ve', '/t', 'REG_SZ', '/d', manifest, '/f',
    ], { windowsHide: true });
  }));
  const failures = results.filter((result) => result.status === 'rejected');
  if (failures.length) throw new AggregateError(failures.map((result) => result.reason), 'Native host registration failed');
}

module.exports = { registerBrowserHosts };
