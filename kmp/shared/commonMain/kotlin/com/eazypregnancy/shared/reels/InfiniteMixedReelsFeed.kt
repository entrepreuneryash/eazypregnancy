package com.eazypregnancy.shared.reels

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/**
 * Shared Compose Multiplatform full-screen vertical Reels feed.
 * Uses VerticalPager with tight viewport recycling (`beyondViewportPageCount = 1`)
 * and expects platform-native video playback surfaces (`androidMain`: Media3 ExoPlayer,
 * `iosMain`: AVPlayer) that automatically pause/release offscreen players for 60fps
 * scrolling performance on both Android and iOS.
 */

enum class ReelKind { VIDEO, RECIPE, ARTICLE }

data class UnifiedReelItem(
    val id: String,
    val kind: ReelKind,
    val title: String,
    val subtitle: String,
    val mediaUrl: String? = null,
    val ctaLabel: String,
)

@Composable
expect fun PlatformVideoSurface(
    videoUrl: String,
    isActive: Boolean,
    isMuted: Boolean,
    modifier: Modifier = Modifier,
)

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun InfiniteMixedReelsFeed(
    items: List<UnifiedReelItem>,
    initialIndex: Int = 0,
    onOpenDetail: (UnifiedReelItem) -> Unit,
    onClose: () -> Unit,
) {
    // Huge virtual page count enables smooth seamless looping without reallocating lists.
    val safeItems = remember(items) { items.ifEmpty { return@remember emptyList() } }
    val virtualCount = if (safeItems.isEmpty()) 0 else Int.MAX_VALUE
    val startPage = remember(safeItems) {
        if (safeItems.isEmpty()) 0
        else (virtualCount / 2) - ((virtualCount / 2) % safeItems.size) + initialIndex
    }

    val pagerState = rememberPagerState(initialPage = startPage) { virtualCount }
    var muted by remember { mutableStateOf(true) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF140F17)),
    ) {
        VerticalPager(
            state = pagerState,
            beyondViewportPageCount = 1, // Keep memory tight on both Android & iOS
            key = { page -> "${page}_${safeItems[page % safeItems.size].id}" },
            modifier = Modifier.fillMaxSize(),
        ) { page ->
            val item = safeItems[page % safeItems.size]
            val isActive = pagerState.currentPage == page

            Box(modifier = Modifier.fillMaxSize()) {
                if (item.kind == ReelKind.VIDEO && item.mediaUrl != null) {
                    PlatformVideoSurface(
                        videoUrl = item.mediaUrl,
                        isActive = isActive,
                        isMuted = muted,
                        modifier = Modifier.fillMaxSize(),
                    )
                }

                // High-contrast scrim for crisp editorial text readability
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Transparent, Color(0xCC000000)),
                            ),
                        ),
                )

                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(start = 16.dp, end = 76.dp, bottom = 32.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(text = item.kind.name.lowercase().replaceFirstChar { it.uppercase() }, color = Color.White.copy(alpha = 0.78f))
                    Text(text = item.title, color = Color.White)
                    Text(text = item.subtitle, color = Color.White.copy(alpha = 0.85f))
                    Button(onClick = { onOpenDetail(item) }) {
                        Text(item.ctaLabel)
                    }
                }
            }
        }
    }
}
