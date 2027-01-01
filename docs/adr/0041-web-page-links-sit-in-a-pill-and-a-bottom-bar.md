# The web app's page links sit in one pill at the top, and in a bottom bar on a phone

Every page of the web app's main layout reaches Home, the Library, Friends and Recommendations, Media Search, Send feedback and the account menu, at a desktop's width and at a phone's. So they sit in one place, the same on every page:

- **From 900px**: one sticky aubergine pill at the top holds the brand (a link to Home), the four pages by name, the search field, Send feedback and the account menu. It must fit on one line at 900px in French, the longest of our languages.
- **Under 900px**: the pill keeps the brand's mark, the search field, Send feedback as an icon and the account menu. The four pages move to a fixed bottom bar, icon over name, where a thumb reaches them.
- The current page is yellow and carries `aria-current="page"`. The links are one `<nav>` landmark, "Pages"; only one of the two shapes is shown at a time.
- Header and content share one left edge, at most 1180px wide. The privacy policy link sits in the footer, above the bottom bar.
- Toasts, the Feedback panel and the usage statistics question sit clear of the header and the bottom bar, and `scroll-padding` keeps a focused control out from under them. Their heights are CSS variables (`--nav-top`, `--nav-bottom`, `--toast-room` in `apps/web/src/index.css`), set only while the main layout is on the page.
- Friends and Recommendations have their links now, before their pages are built: each opens a short "coming to the web" page. Any other address shows "not found" inside the same layout, so no address is a dead end.
- Every page of the main layout opens with or without a session (ADR 0007); opening one never creates a Guest.

This comes from [Prototype where the web app's page links sit](https://github.com/ruslan-volkov/watchline/issues/465), then the visual directions prototype (#459), whose chosen look, Orbit II, draws the links as a floating pill. The spec of the web app's first release (#548) settled the rest.

## Considered Options

The #465 prototype tried eight places for the links, at a desktop's and a phone's width:

- **Masthead**: a tall header with the brand and the links under it. Costs height on every page.
- **Floating dock**: the links in a pill floating at the bottom on every width. Far from the search field, and it covers content on a desktop.
- **Deck** and **Edge tabs**: the links as cards or tabs on the side of the page. New to people, and they eat width the Library's posters need.
- **Links inside the search field**: compact, but a person looks for pages where they expect links, not in a field.
- **Icon rail** and **Sidebar**: a column on the left, common in tools. They take width on every page and leave a phone with a menu to open. Console mode, a later layout choice, may still take this shape.
- **Top tabs**, with a bottom bar under 900px: what the earlier prototypes chose. The pill is these tabs, drawn in Orbit II's look.

## Consequences

- A new page in the main layout gets a link only if it is one of the four places a person goes to. Anything else opens from a page, the search field or the account menu, so the pill still fits at 900px in French. `navigation.e2e.ts` fails when it no longer does.
- Counts on Friends and Recommendations, which the prototypes drew as yellow dots, come with those pages in the third release.
- The account menu stays a popover in the pill, without a Settings link: the Settings pages come in the second release.
- Send feedback moved from the page's corner, where #426 put it, into the pill. Its panel opens under the header on the right.
- The pill is an aubergine block on both themes. Inside it, the `.night` class gives its children the dark theme's colors, and a deeper aubergine on the dark theme (`colorSchemeStyles` in `apps/web/src/theme/tailwindTheme.ts`). Panels it opens are portalled to `<body>` and keep the page's theme.
