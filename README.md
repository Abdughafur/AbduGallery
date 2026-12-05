# AbduGallery

A lightweight browser-based photo and video library inspired by the visual language and browsing experience of macOS Photos.

AbduGallery is built with HTML, CSS, and vanilla JavaScript. Media files are stored in the browser using IndexedDB; the app does not upload them to a remote service.

## Version 2.1 Beta

This beta focuses on bringing the desktop browsing experience closer to macOS Photos while preserving AbduGallery's existing media-management features.

### Interface updates
- Refined macOS-style sidebar, toolbar, typography, spacing, and selection states.
- Photo-first thumbnail grid with reduced card decoration.
- Day-based library sections (currently based on the file's stored import date, not EXIF capture metadata).
- Adjustable thumbnail size.
- Newest-first and oldest-first sorting.
- Light and dark appearances that follow the operating system preference.
- Dark media viewer with simplified controls.

### Existing features
- Import images and videos using the file picker or drag and drop.
- Browse All Media, Recents, Images, Videos, Favorites, Albums, and Trash.
- Create albums and move selected media between albums.
- Favorite, restore, move to Trash, and permanently delete media.
- Search by filename, media type, or album name.
- Bulk selection and actions.
- Lazy-loaded thumbnails and a custom video player.
- Keyboard navigation and shortcuts.

### Reliability
- User-provided album and media names are inserted as text rather than interpreted as HTML.
- IndexedDB remains the local media store. Available storage is controlled by the browser and device; it is not unlimited.

## Tech stack
- HTML5
- CSS3
- Vanilla JavaScript (ES modules)
- IndexedDB
- Intersection Observer API

## Run locally
1. Clone the repository.
2. Open the project with a local static server.
3. Visit the local address in a modern browser.

Because the app uses JavaScript modules and IndexedDB, running it through a local server is recommended instead of opening the HTML file directly.

## Data and privacy
Imported media is stored in the browser's IndexedDB on the current browser profile and device. Clearing site data, changing browsers, or using another device does not automatically transfer the library. Keep separate copies of important original files.

## Project status
Version 2.1 is a beta iteration. Features and visual details may continue to change.

---

Created by **Abdughafur**.
