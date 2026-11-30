# tsundoko

## 0.2.0

### Minor Changes

- [#186](https://github.com/Robot-Inventor/tsundoko/pull/186) [`33c6113`](https://github.com/Robot-Inventor/tsundoko/commit/33c61138c39291d78f5e6fe65982ac2b3aecfb6a) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - feat!: paginate bookmark lists with cursor-based infinite scroll

- [#182](https://github.com/Robot-Inventor/tsundoko/pull/182) [`cfd2eb7`](https://github.com/Robot-Inventor/tsundoko/commit/cfd2eb710cac4a92baeb377e252a10d9f504ff68) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - feat: show dates and times in the user's locale and time zone

- [#183](https://github.com/Robot-Inventor/tsundoko/pull/183) [`d7b9dc3`](https://github.com/Robot-Inventor/tsundoko/commit/d7b9dc3c054113b4d789a241b1f7b30978f0ffdb) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - feat: show a banner when the network connection is lost and when it returns

- [#185](https://github.com/Robot-Inventor/tsundoko/pull/185) [`65c6cad`](https://github.com/Robot-Inventor/tsundoko/commit/65c6cad8fa7a771b62fffc1060fd810505e5ea67) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - feat: allow adding bookmarks by drag-and-drop or pasting

- [#146](https://github.com/Robot-Inventor/tsundoko/pull/146) [`67e4719`](https://github.com/Robot-Inventor/tsundoko/commit/67e47195c6c6c6e829a6815f691c0184f3e1cb4c) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - feat: add bookmark sorting to tag pages

- [#147](https://github.com/Robot-Inventor/tsundoko/pull/147) [`6608839`](https://github.com/Robot-Inventor/tsundoko/commit/6608839b22a787fdffc461ec1bcc4f4bbe3bb956) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - feat: add optional reader view for bookmarks

### Patch Changes

- [#178](https://github.com/Robot-Inventor/tsundoko/pull/178) [`0024bbf`](https://github.com/Robot-Inventor/tsundoko/commit/0024bbfc2c11ec6c8f0dc5bfb69575019d8206fe) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - fix: detect undeclared page encodings to prevent garbled bookmark titles and article content

- [#143](https://github.com/Robot-Inventor/tsundoko/pull/143) [`6b8029b`](https://github.com/Robot-Inventor/tsundoko/commit/6b8029bd875c001d1f65e6f97512e51b1786ce29) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - fix: accept longer image URLs than bookmarks

- [#169](https://github.com/Robot-Inventor/tsundoko/pull/169) [`942215c`](https://github.com/Robot-Inventor/tsundoko/commit/942215cfa6a3ba61dcec86d57708ebd5aef4550e) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - refactor: move client API state to TanStack Query

- [#150](https://github.com/Robot-Inventor/tsundoko/pull/150) [`70a10bc`](https://github.com/Robot-Inventor/tsundoko/commit/70a10bc34b99cfdd328928de9aefe680177f9390) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - fix: allow WebAssembly compilation for the reader view without enabling JavaScript eval

- [#179](https://github.com/Robot-Inventor/tsundoko/pull/179) [`d7a6d42`](https://github.com/Robot-Inventor/tsundoko/commit/d7a6d42263d01167f5121e589fd4a55009e37e1b) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - fix: save bookmarks whose preview fetch is rejected

    Hosts such as Amazon reject server-side fetches from datacenter IP
    addresses, which made affected URLs impossible to add. A failed page
    preview now still saves the bookmark, titled with the URL's hostname,
    and the underlying fetch error is logged for diagnosis.

    Closes [#162](https://github.com/Robot-Inventor/tsundoko/issues/162)

- [#180](https://github.com/Robot-Inventor/tsundoko/pull/180) [`939824b`](https://github.com/Robot-Inventor/tsundoko/commit/939824bed4be9a8d59e5a7a825112dd7aebfd2c0) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - fix: show the description in reader view when the article body was not saved

## 0.1.0

### Minor Changes

- [#136](https://github.com/Robot-Inventor/tsundoko/pull/136) [`41a62a4`](https://github.com/Robot-Inventor/tsundoko/commit/41a62a4d514fcc119854a97c3fb7396cff2d81f8) Thanks [@Robot-Inventor](https://github.com/Robot-Inventor)! - feat: v0.1.0
