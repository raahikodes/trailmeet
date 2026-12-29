// electron-builder configuration.
//
// Signing modes:
// - With Apple Developer credentials present (CSC_LINK or CSC_NAME, plus
//   APPLE_ID / APPLE_APP_SPECIFIC_PASSWORD / APPLE_TEAM_ID for notarization),
//   the app is Developer ID signed and notarized for distribution to any Mac.
// - Without credentials (local builds), the app is ad-hoc signed so macOS
//   sees a valid bundle signature instead of reporting it as "damaged".

const realSigningConfigured = Boolean(process.env.CSC_LINK || process.env.CSC_NAME)

/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: "dev.raahikodes.trailmeet",
  productName: "Trailmeet",
  artifactName: "${productName}-${version}-${arch}.${ext}",
  files: [
    "dist-electron/**/*",
    "out/**/*",
    "package.json"
  ],
  directories: {
    output: "release",
    buildResources: "build"
  },
  mac: {
    category: "public.app-category.developer-tools",
    icon: "build/icon.icns",
    identity: realSigningConfigured ? undefined : "-",
    forceCodeSigning: true,
    hardenedRuntime: realSigningConfigured,
    gatekeeperAssess: false,
    notarize: realSigningConfigured ? undefined : false,
    target: [
      {
        target: "dmg",
        arch: [
          "arm64"
        ]
      }
    ]
  },
  dmg: {
    title: "${productName} ${version}",
    artifactName: "${productName}-${version}-${arch}.${ext}",
    contents: [
      {
        x: 140,
        y: 220
      },
      {
        x: 400,
        y: 220,
        type: "link",
        path: "/Applications"
      }
    ]
  }
}
