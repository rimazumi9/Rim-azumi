package com.rimazumi.app

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CompatibilityHelperTest {

    private val baseUrl = "https://ais-pre-maudmic6asfmrywmwup7om-632701662749.europe-west2.run.app"

    @Test
    fun internalOrigin_matchesAppHostAndLocalAssets() {
        assertTrue(
            CompatibilityHelper.isInternalOrigin(
                "ais-pre-maudmic6asfmrywmwup7om-632701662749.europe-west2.run.app",
                baseUrl
            )
        )
        assertTrue(CompatibilityHelper.isInternalOrigin("appassets.androidplatform.net", baseUrl))
        assertFalse(CompatibilityHelper.isInternalOrigin("evil.example.com", baseUrl))
        assertFalse(CompatibilityHelper.isInternalOrigin(null, baseUrl))
    }

    @Test
    fun oauthHost_recognizesSupportedProviders() {
        assertTrue(CompatibilityHelper.isOAuthHost("accounts.google.com"))
        assertTrue(CompatibilityHelper.isOAuthHost("www.facebook.com"))
        assertTrue(CompatibilityHelper.isOAuthHost("m.facebook.com"))
        assertTrue(CompatibilityHelper.isOAuthHost("x.com"))
        assertTrue(CompatibilityHelper.isOAuthHost("twitter.com"))
        assertFalse(CompatibilityHelper.isOAuthHost("example.org"))
        assertFalse(CompatibilityHelper.isOAuthHost(""))
    }

    @Test
    fun requiredImageReadPermissions_returnsAtLeastOnePermission() {
        val perms = CompatibilityHelper.requiredImageReadPermissions()
        assertTrue(perms.isNotEmpty())
    }
}
