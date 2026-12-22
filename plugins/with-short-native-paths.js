const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * The Android Gradle plugin sets CMAKE_OBJECT_PATH_MAX to 1024, which stops CMake from shortening
 * long object paths. Windows then fails at 260 characters. This turns the shortening back on.
 */
module.exports = function withShortNativePaths(config) {
  return withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes('CMAKE_OBJECT_PATH_MAX')) {
      const next = c.modResults.contents.replace(
        /defaultConfig\s*\{/,
        `$&\n        externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=240" } }`,
      );
      if (next === c.modResults.contents) throw new Error('with-short-native-paths: defaultConfig not found');
      c.modResults.contents = next;
    }
    return c;
  });
};
