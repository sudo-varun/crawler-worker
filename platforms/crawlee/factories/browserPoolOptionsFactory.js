class BrowserPoolOptionsFactory {
  constructor(config) {
    this.config = config.fingerprint;
    this.devices = ['desktop'];
    this.operatingSystems = ['macos'];
  }

  get() {
    const config = {
      useFingerprints: this.config?.use ?? true,
      fingerprintOptions: {
        fingerprintGeneratorOptions: {
          operatingSystems: this.config?.operatingSystems ?? this.operatingSystems,
          devices: this.config?.devices ?? this.devices,
        }
      }
    };

    if (this.config?.browsers) {
      config.fingerprintOptions.fingerprintGeneratorOptions.browsers = this.config?.browsers;
    }

    return config;
  }
}

module.exports = BrowserPoolOptionsFactory;