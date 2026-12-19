import java.net.URI
import java.util.Base64

// The website the app talks to: --dart-define=API_BASE_URL=..., else the live site (keep in step with
// liveSite in lib/api.dart). Its host is also the domain whose property links open in the app.
val liveSite = "https://property99.vercel.app"
val dartDefines: List<String> = (project.findProperty("dart-defines") as String?).orEmpty()
    .split(",").filter { it.isNotBlank() }
    .map { String(Base64.getDecoder().decode(it)) }
val apiBase: String = dartDefines.firstOrNull { it.startsWith("API_BASE_URL=") }?.substringAfter("=") ?: liveSite
val apiHost: String = runCatching { URI(apiBase).host }.getOrNull().orEmpty()

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "in.nivara.nivara"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "in.nivara.nivara"
        manifestPlaceholders["appLinkHost"] = apiHost.ifEmpty { URI(liveSite).host }
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    val releaseKeystore = System.getenv("NIVARA_ANDROID_KEYSTORE")
    if (!releaseKeystore.isNullOrBlank()) {
        signingConfigs.create("production") {
            storeFile = file(releaseKeystore)
            storePassword = requireNotNull(System.getenv("NIVARA_ANDROID_STORE_PASSWORD"))
            keyAlias = requireNotNull(System.getenv("NIVARA_ANDROID_KEY_ALIAS"))
            keyPassword = requireNotNull(System.getenv("NIVARA_ANDROID_KEY_PASSWORD"))
        }
        buildTypes.getByName("release").signingConfig = signingConfigs.getByName("production")
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

// Release builds must point at a public HTTPS API, never a developer machine.
// The Flutter tool passes --dart-define values to Gradle as base64 in the dart-defines property.
if (gradle.startParameter.taskNames.any { it.contains("Release", ignoreCase = true) }) {
    val host = apiHost
    val local = host.isEmpty() || host == "localhost" || host == "10.0.2.2" ||
        host.startsWith("127.") || host.startsWith("10.") || host.startsWith("192.168.")
    if (!apiBase.startsWith("https://") || local) {
        throw GradleException(
            "Release builds need --dart-define=API_BASE_URL=https://<public API host> (got '$apiBase')."
        )
    }
}
