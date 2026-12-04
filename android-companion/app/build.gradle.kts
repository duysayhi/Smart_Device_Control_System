plugins {
    id("com.android.application") version "8.5.2"
    id("org.jetbrains.kotlin.android") version "2.0.20"
}

val releaseStorePath = System.getenv("PC_KEYSTORE_PATH")
val releaseStorePassword = System.getenv("PC_KEYSTORE_PASS")
val releaseKeyAlias = System.getenv("PC_KEY_ALIAS")
val releaseKeyPassword = System.getenv("PC_KEY_PASS")
val hasReleaseSigning = listOf(releaseStorePath, releaseStorePassword, releaseKeyAlias, releaseKeyPassword)
    .all { !it.isNullOrBlank() }
check(hasReleaseSigning || listOf(releaseStorePath, releaseStorePassword, releaseKeyAlias, releaseKeyPassword)
    .all { it.isNullOrBlank() }) { "Provide all four Android release signing settings together." }
val publicOrigin = "https://phone-commander-uat.vercel.app"
val debugOrigin = providers.gradleProperty("pcCompanionDebugOrigin").orElse(publicOrigin).get()
check(debugOrigin == publicOrigin || Regex("""http://127\.0\.0\.1:[1-9]\d{3,4}""").matches(debugOrigin)) {
    "The Companion debug endpoint must be the public origin or loopback."
}

android {
    namespace = "app.phonecommander.companion"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.phonecommander.companion"
        minSdk = 26
        targetSdk = 34
        versionCode = 2
        versionName = "1.1.0"
        buildConfigField("String", "COMPANION_ORIGIN", "\"$publicOrigin\"")
    }

    if (hasReleaseSigning) signingConfigs {
        create("release") {
            storeFile = file(checkNotNull(releaseStorePath))
            storePassword = releaseStorePassword
            keyAlias = releaseKeyAlias
            keyPassword = releaseKeyPassword
            enableV1Signing = true
            enableV2Signing = true
            enableV3Signing = true
        }
    }

    flavorDimensions += "tier"
    productFlavors {
        create("lite") {
            dimension = "tier"
            versionNameSuffix = "-lite"
        }
        create("full") {
            dimension = "tier"
            versionNameSuffix = "-full"
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".qa"
            buildConfigField("String", "COMPANION_ORIGIN", "\"$debugOrigin\"")
        }
        release {
            isMinifyEnabled = false
            isDebuggable = false
            signingConfig = signingConfigs.findByName("release")
        }
    }
    buildFeatures { buildConfig = true }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
}
