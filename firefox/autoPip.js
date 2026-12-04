// Copyright 2025 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

(() => {
  const browserAPI = typeof browser !== "undefined" ? browser : chrome;

  function getAllVideos(root = document) {
    const videos = Array.from(root.querySelectorAll("video"));
    const elements = root.querySelectorAll("*");
    for (const el of elements) {
      if (el.shadowRoot) {
        videos.push(...getAllVideos(el.shadowRoot));
      }
    }
    return videos;
  }

  function findLargestPlayingVideo() {
    const videos = getAllVideos()
      .filter((video) => {
        if (video.readyState === 0) return false;
        const rect = video.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .sort((v1, v2) => {
        // Prioritize currently playing videos
        const v1Playing = !v1.paused && !v1.ended && v1.currentTime > 0;
        const v2Playing = !v2.paused && !v2.ended && v2.currentTime > 0;
        if (v1Playing !== v2Playing) {
          return v2Playing ? 1 : -1;
        }
        const r1 = v1.getBoundingClientRect();
        const r2 = v2.getBoundingClientRect();
        return (r2.width * r2.height) - (r1.width * r1.height);
      });

    return videos[0];
  }

  function updateMediaSessionHandler(enabled) {
    if (!("mediaSession" in navigator) || typeof navigator.mediaSession.setActionHandler !== "function") {
      return;
    }
    try {
      navigator.mediaSession.setActionHandler(
        "enterpictureinpicture",
        enabled
          ? () => {
              // If already in PiP, avoid redundant requests
              if (document.pictureInPictureElement) {
                return;
              }
              const video = findLargestPlayingVideo();
              if (video) {
                // Override sites that explicitly disable Picture-in-Picture
                if (video.disablePictureInPicture) {
                  video.disablePictureInPicture = false;
                }
                video.requestPictureInPicture().catch(() => {});
              }
            }
          : null
      );
    } catch {
      // Action handler not supported in this browser environment
    }
  }

  updateMediaSessionHandler(true);

  if (browserAPI?.storage?.onChanged) {
    browserAPI.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === "local" && "autoPip" in changes) {
        updateMediaSessionHandler(Boolean(changes.autoPip.newValue));
      }
    });
  }
})();
