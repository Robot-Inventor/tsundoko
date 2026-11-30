---
"tsundoko": patch
---

fix: save bookmarks whose preview fetch is rejected

Hosts such as Amazon reject server-side fetches from datacenter IP
addresses, which made affected URLs impossible to add. A failed page
preview now still saves the bookmark, titled with the URL's hostname,
and the underlying fetch error is logged for diagnosis.

Closes #162
