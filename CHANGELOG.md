# Landscape Lifecycle Transition (February 2026)
*Note: since February 2026, Landscape UI follows the Landscape Server Release Specification (CalVer YY.MM.Point.Patch), starting with 26.10.0.1081-beta. Versions 1.23.0 and earlier used semantic versioning.*

---

## 27.04.0.1417-beta

### Minor Changes

- Added a "Replace existing" action for pending instances, to replace an existing instance that lost its registration instead of creating a duplicate.

## 27.04-beta.5

### Minor Changes

- Show clearer errors when importing packages into a local repository.
- Make the mirror, local repository, publication and publication target dropdowns searchable when they have at least 5 options.
- Match any part of the name, not just the start, when searching mirrors, local repositories, publications and publication targets.

### Patch Changes

- Block mirror removal when publications exist and link to the mirror's filtered publications.
- Allow running scripts on selected instances without a reported OS from the instance details and Instances pages, with a warning. Windows instances remain excluded.
- Press Enter to accept code suggestions in the code editor.
- Remove extra spacing under Cancel buttons.
- Show a confirmation notification after adding a script, and sync the Scripts, Autoinstall files, and Upgrades side panels with the URL.
- Keep archived and redacted scripts and script profiles accessible from the empty states.
- Remove unnecessary recovery key requests that created misleading event log entries.

## 27.04-beta.4

### Minor Changes

- Show duplicate script and script-profile titles as inline validation errors in create/edit forms.
- Show activity groups in the activities page instead of children
- Replaced Monaco code editor with Code Mirror code editor.

### Patch Changes

- Align the account details with the theme setting on the General account settings page, and add space between the name and email.
- Single-instance snap actions now confirm before queueing and warn about classic confinement. You can change channels from the Snaps tab, and holds are indefinite.
- Show active status highlight on the instances menu tab when browsing single instances.
- Require at least one hour for upgrade and reboot profile expiration, and prevent whitespace from bypassing validation. Show clear guidance to enter a whole number of hours, at least 1, for missing or malformed expiration input.
- Fix header actions using outdated values after updates, for example the WSL limits edit panel.
- Added an error state page for the legacy license page when download URLs could not be obtained, and limited the entitlement loading check to 5 seconds to unblock the menu bar tabs.
- Fixed issue where it was not possible to archive a script profile.
- Restore breadcrumb alignment and spacing in page headers.
- Fix role creation when the optional description is left blank. Show role descriptions in the roles table and as a read-only field when editing roles.
- Fix package profile constraint editing so any-version saves work, the version field is cleared and disabled for Any, and invalid edits can be corrected and saved without a stuck loading state.
- Require descriptions when editing or duplicating package profiles to prevent rejected requests with empty descriptions.
- Migrate the export form attribute groups to the Pragma Accordion
- Fix stylesheet ordering in production builds so filter options render as intended.
- Escape quotes and backslashes in local repository and publication target searches while preserving prefix matching.
- Add a maximum value when staff accounts edit WSL limits.
- Clarify that signature-preserving mirrors do not display packages
- Add default error message for notifications

## 26.10.0.9

### Minor Changes

- Serve the new web portal under `/portal/` instead of `/new_dashboard/`
- Add package management at scale: manage deb packages across the selected instances from the instances page, with warnings when a selection exceeds the limits
- Add bulk snap management actions to the instances page. Confirmations show the chosen channel or revision for each snap, and instances that can't manage snaps, such as Windows, are left out.
- Redesign instance status, upgrade and tag indicators as accessible labelled pills (colour, icon and text), move the Upgrades column before Status, collapse overflowing table tags behind a counter like statuses, add a dedicated Upgrades filter (security/regular), show a neutral "N/A" pill when upgrades don't apply, and let status, upgrade and tag pills filter the table when clicked. Expanded status/tag cells now collapse when clicking anywhere outside the pop-over, including elsewhere in the same row.
- Add an instance compliance report side panel
- Add TSV export UI for instances and activities, gated by a feature flag
- Add an information tip to the instances page with the account name and a link to documentation on registering new instances
- Add an Available version column to an instance's Packages tab
- Show publishing status for publications, syncing status for mirrors and package import status for local repositories
- Add buttons to cancel ongoing publishing attempts, mirror updates and local repository package imports, when enabled on the server
- Add mirror package tab and filter options, with a tooltip explaining the "Include dependencies in filter" checkbox
- Add a Preserve signatures option to the mirror add and edit forms and details view. Checking it clears the package filter.
- Add help text and an announcement for signature-preserving mirrors to clarify update behavior
- Show an approximate page count in the mirror and local repository package lists when there are over 1000 packages
- Show errors consistently in the side panels for mirrors, local repositories, publications and publication targets
- Remove the Applied column from repository profiles
- Add a side panel to view access group details, and another to edit an access group's title
- Add completion time, instance name and creator to activities, and hide the instance field in a single instance's activity side panel
- Show pending user activities in the Users tab and edit form, with links to activity details
- Add WSL profile compliance warning
- Add a licenses page with information on active licenses
- Add a legacy license page for self-hosted licensing, bringing it in line with the legacy UI
- Show administrator limits, remove pagination from the administrators page, and fix the administrator documentation link
- Add an About page that summarizes the UI and server versions and links to useful resources
- Move the theme setting from the account settings sidebar to Account settings > General and add a "System default" option that follows the OS color scheme
- Show a badge on the Alerts navigation menu item
- Label the link to the classic UI as "legacy portal" in the navigation and remove the "New portal" label
- Replace the overview page pie chart with a more accessible donut chart
- Add missing loading states for buttons
- Keep side panel submit buttons enabled until the form is saving. Some flows, such as importing repository packages, may still disable the button after a validation failure.

### Patch Changes

- Group the instances page actions into menus that fit the screen: they collapse into an Actions menu on smaller screens and open in the direction with room, and the Columns menu no longer jumps when first opened
- Add an empty state to the instances page that still shows the pending instances banner, and fix a broken link on the scripts page
- Refresh the instances list after approving pending instances, so new instances appear without reloading the page
- Hide pending instances without an error notification when the user lacks permission to view them
- Default the access group to Global in the Review pending instances form
- Fix the learn more link in the pending-instance review and approval steps to point to the automatic registration documentation
- Fix instances header spacing and alignment
- Fix consecutive instance removals not working
- Fix upgrade alert links to filter instances by upgrades
- Don't upgrade packages that are excluded in the Packages tab of the Upgrades form
- The Packages tab badge on an instance now shows the number of upgradable packages
- Remove ellipsis overflow from the table header checkbox in the instance packages empty list
- Fix snap install, switch channel and hold actions ignoring the chosen channel, revision, hold time and classic confinement, so classic-confined snaps can now be installed
- Update single-instance snap actions to align with bulk snap actions
- Disable the snap Switch channel button, and explain why, when there are no other channels to switch to
- Fix radio button alignment in the run scripts side panel and the single instance hold snaps form
- Show the total number of targeted instances in the script-run confirmation when the preview list is partial, and stop the instance picker and preview from inheriting the page's pagination
- Rename "delete script" to "redact script", and explain that script and script profile titles cannot be reused, even after archiving or redacting them
- Add a message for when a scripts search returns no results
- Show a WSL host's Ubuntu Pro subscription instead of an empty state, and hide token actions on non-Ubuntu hosts
- Fix the WSL profile non-compliant instances side panel opening underneath the WSL profile details
- Fix misleading validation text in the Add WSL profile form
- Show an error when USG profile creation fails
- Show the correct last and next run times for USG profiles outside UTC, and show an error instead of a success message when editing or duplicating a USG profile fails
- Fix the USG audit download form defaulting to a future date for users ahead of UTC, which blocked audit generation
- Fix the passed and failed instance links on the USG profiles page
- Zero-pad reboot profile schedule times so they display consistently
- Fix profiles side panels' cancel and close behavior to be consistent with the new design
- Fix profiles pages' header disappearing during loading
- Redirect /profiles and /repositories to the first item in their submenu
- Validate the deb line when adding a repository profile source
- Show the GPG key fingerprint in the sources table of repository profiles
- Show the GPG key in mirrors and publications, unlock publication distribution fields when the mirror doesn't preserve signatures, and lock the link type field for publication targets
- Fix removing a mirror's GPG key. The edit mirror form now lets you keep the current key, remove it or add a new one.
- Fix the mirror update modal so its checkboxes don't block each other, and clarify their labels
- Show the correct source type and authentication for older mirrors
- Allow http URLs for mirror sources
- Rename the Ubuntu Pro mirror token field to "Bearer token", clarify that it is not the Ubuntu Pro subscription token, and mask the entered token
- Fix Ubuntu Pro mirror archive root
- Fix mirror pagination when there are more than 20 mirrors
- Sort the local repositories packages list so it stays consistent
- Allow selecting more than one architecture when creating a publication
- Publish new publications automatically, and clean up older packages when publishing
- Make adding a publication and publishing a mirror or local repository to a new publication behave the same way
- Standardize publication settings behavior and adjust other publication fields
- Make publication automatic installs and upgrades settings less confusing
- Show the publication target display name in the publish forms for mirrors and local repositories, and fix the spacing of checkboxes with tooltips
- Show the Associated publications table in publication targets even when it's empty
- Make repositories success notifications consistent and add a link to update a mirror after creating it
- Show the resources that loaded, and mark the rest as unreachable, when only some can be loaded
- Show an error when creating a role fails instead of failing silently
- Make the primary group optional when adding a user, with "Use system default" selected initially. Show a success notification with a "View activity" action when user creation is queued.
- Stop sending blank optional fields when creating a user, and require a name in the edit user form
- Clearing location and phone numbers when editing a user now works
- Fix the confirmation modals on an instance's users panel not closing on confirm
- Accept the same email addresses as the server on the login, invite administrator, edit user and self-hosted account creation forms, including plus addressing such as user+tag@example.com
- Fix saving profile details when no default organization is selected
- Send people to the default location of their account when they sign in again after signing out
- Fix invitation links redirecting signed-in users to the home page instead of showing the accept/reject form
- Move the account name from API credentials to organization settings as a read-only field
- Rephrase the text in the Remove instance from Landscape modal
- Update the welcome modal to make the new portal the default
- Wait for typing to pause before searching, instead of sending a request after each character
- Remove search chips from appearing when performing a search
- Keyboard accessibility and arrow-key navigation for the saved searches dropdown
- Close expanded cells and info items with the Escape key
- Collapse table header action buttons and filters on medium screens so the search bar stays visible in the WSL, Activities and Processes views
- Fix side panels not reopening when navigating back
- Fix some modals opening behind the navigation menu
- Fix success notifications timing out too early and not updating properly
- Refresh the look of badges, cards and breadcrumbs
- Fix table backgrounds in dark side panels
- Fix empty state spacing and links that used to be buttons
- Fix empty space beside links allowing hovering and clicking
- Fix external link icon styling
- Fix styling for the Autoinstall files side panel
- Fix a security issue with links that open in a new tab, and dark mode text contrast for password constraints
- Disable autocomplete suggestions for the AWS access key ID and keep password manager suggestions for secrets and passwords
- Fix a grammar mistake in the search help popup on the Instances page
- Update axios, dompurify, follow-redirects, undici and other dependencies to patched versions to resolve security advisories

## 26.10.0.1081-beta

### Minor Changes

- Update instance modals
- Bulk deletion of instances
- Deb Archive
- Select instances across pages
- Add recovery key management feature for instances
- Support for v2 deletion endpoint
- Add new feature to upgrade distributions for instances
- Rename "security profiles" to "USG profiles"

### Patch Changes

- fix account-scoped alerts
- Added spacing between the text and the link in the pending instances notification.
- move version info to the bottom of navigation sidebar
- Remove undo action from activities
- fix issue where package profiles search shows up in package constraints side panel
- Add missing search terms
- Keep icons in the collapsed buttons inside button dropdowns
- Initial transition to Landscape Server release cycle and CalVer versioning.
- Fix organization switching by more precise cache invalidation
- Fix edit local repository not refetching issue and some pages' side panels leaving behind name path param after closing
- Fix registration key not set to null
- Initial synchronization with Landscape Server release cycle and CalVer versioning.
- Fix computer alert always showing as Online in detailed instance view
- Fix mirror packages count to also consider `""` as not having a `nextPageToken`.
- mirror fixes
- Pass empty array to API to remove tags from profiles; fix type error and failing test related to filesystem target link method.
- Use batchGet for fewer API calls, standardize missing dates.
- Include Monaco editor in bundle
- Correctly call API hooks for removing upgrade and USG profiles. Fix /publications API query for getting by publicationTarget
- Add polling to validate packages before importing
- Fix bug causing saved searches dropdown to appear above wide sidepanels and modals
- Added line wrapping to error output on /repositories/mirrors
- Add access_group param to repository profile PUTs so that the backend doesn't reset it to Global
- Move columns filter outside filters dropdown for instances table
- Fix CSS ordering inconsistency between dev and production builds
- Fixed an issue where the wrong Windows instance was targeted during a WSL reinstallation
- - Add missing buttons to script details panel - Add ability to edit a script before running - Fix large script attachments not being uploaded properly - Fix audit and tailor security profile files not being downloaded properly
- fix long script bodies
- Fix PAM users being unable to log in to the UI
- Disable ResponsiveButtons when all items are disabled

# [1.23.0](https://github.com/canonical/landscape-ui/compare/v1.22.0...v1.23.0) (2026-01-08)


### Bug Fixes

* add missing ubuntu pro info ([#426](https://github.com/canonical/landscape-ui/issues/426)) ([425b1c7](https://github.com/canonical/landscape-ui/commit/425b1c7496ac5a32a7c8f2c149c63d8a401a8bc1))
* change cve links to ubuntu.com ([#384](https://github.com/canonical/landscape-ui/issues/384)) ([fabf4d0](https://github.com/canonical/landscape-ui/commit/fabf4d029516aaade9096cef992464afec02e290))
* Instance page filters changes ([#432](https://github.com/canonical/landscape-ui/issues/432)) ([57914ed](https://github.com/canonical/landscape-ui/commit/57914ede35259904104f4fc6fd9add1deee67c01))
* prevent submitting login form twice if error occurs ([#438](https://github.com/canonical/landscape-ui/issues/438)) ([5b1fbd9](https://github.com/canonical/landscape-ui/commit/5b1fbd912a8c0190c5cac2aa19c105f07fd09b23))
* remove access group field from edit mode in profiles ([#434](https://github.com/canonical/landscape-ui/issues/434)) ([00ec586](https://github.com/canonical/landscape-ui/commit/00ec5861a3f5a29955b14362e04c8207fea091ff))
* revert TagMultiSelect component ([#424](https://github.com/canonical/landscape-ui/issues/424)) ([c132b71](https://github.com/canonical/landscape-ui/commit/c132b711b4b17f0282dc7abe53ae9e3249f2a602))
* wsl profile remove tags ([#407](https://github.com/canonical/landscape-ui/issues/407)) ([776ab31](https://github.com/canonical/landscape-ui/commit/776ab31b3bdac8a2b23d32c560d99d472d1b5a16))


### Features

* add associated instance links for upgrade and removal profiles ([#404](https://github.com/canonical/landscape-ui/issues/404)) ([e8a92d7](https://github.com/canonical/landscape-ui/commit/e8a92d72170ea67116f739ecb708436a07f1825d))
* add warnings for wsl profiles ([#416](https://github.com/canonical/landscape-ui/issues/416)) ([b2e3efe](https://github.com/canonical/landscape-ui/commit/b2e3efec0ffb4d2ced83d090a4c100a59692cd4a))
* allow wsl profiles to use only_landscape_created ([#401](https://github.com/canonical/landscape-ui/issues/401)) ([99b5ea0](https://github.com/canonical/landscape-ui/commit/99b5ea0b10eebe031c77f2d9cacb5ee8fb57b2dd))
* improve saved searches user experience ([#430](https://github.com/canonical/landscape-ui/issues/430)) ([c63c1a5](https://github.com/canonical/landscape-ui/commit/c63c1a583edd4df42142302ce460bce5a3926dcf))
* rename instance statuses ([#417](https://github.com/canonical/landscape-ui/issues/417)) ([0324c54](https://github.com/canonical/landscape-ui/commit/0324c542eca091c70f3fb01bde00d9161301e2f9))
* update confirmation modal for deleting access group ([#431](https://github.com/canonical/landscape-ui/issues/431)) ([3ac0310](https://github.com/canonical/landscape-ui/commit/3ac03106be0ee94ac93682a20d1929d4d2596e10))

# [1.22.0](https://github.com/canonical/landscape-ui/compare/v1.21.0...v1.22.0) (2025-10-24)


### Bug Fixes

* pnpm-lock ([b43af61](https://github.com/canonical/landscape-ui/commit/b43af61d11662bc4c9055f2aee6b6dbb4893d151))
* prevent infinite request loop in security profiles page ([#394](https://github.com/canonical/landscape-ui/issues/394)) ([2be0483](https://github.com/canonical/landscape-ui/commit/2be04834f84b1fdbf61d1b179a5cd997863d4a95))


### Features

* implement pro token attach and detach ([#395](https://github.com/canonical/landscape-ui/issues/395)) ([d3995f9](https://github.com/canonical/landscape-ui/commit/d3995f937eb6431b1464eee70368d2bdb19dc332))

# [1.21.0](https://github.com/canonical/landscape-ui/compare/v1.20.0...v1.21.0) (2025-10-14)


### Bug Fixes

* revert ppa build action ([#391](https://github.com/canonical/landscape-ui/issues/391)) ([5e25323](https://github.com/canonical/landscape-ui/commit/5e25323883366f1b9d19643e43ab16333e38baea))


### Features

* implement account creation and invitation page ([#390](https://github.com/canonical/landscape-ui/issues/390)) ([4654a00](https://github.com/canonical/landscape-ui/commit/4654a0068b8376a897c5c4630ed3d6d71b44d58b))

# [1.20.0](https://github.com/canonical/landscape-ui/compare/v1.19.0...v1.20.0) (2025-10-09)


### Bug Fixes

* delete wsl children ([#388](https://github.com/canonical/landscape-ui/issues/388)) ([454c770](https://github.com/canonical/landscape-ui/commit/454c770462c684fa2fd572c1525ed635a475c29c))


### Features

* packages tab empty state ([#380](https://github.com/canonical/landscape-ui/issues/380)) ([da17f13](https://github.com/canonical/landscape-ui/commit/da17f13aed705706be3a981f27fba31f9e886af2))
* update feedback link ([a471849](https://github.com/canonical/landscape-ui/commit/a471849d2005a4ba1b4bf90df743731653437cac))

# [1.19.0](https://github.com/canonical/landscape-ui/compare/v1.18.2...v1.19.0) (2025-09-16)


### Features

* associated apt sources can be deleted ([#346](https://github.com/canonical/landscape-ui/issues/346)) ([b37dd2b](https://github.com/canonical/landscape-ui/commit/b37dd2b5618d50a11672a610420435e184ce1937))

## [1.18.2](https://github.com/canonical/landscape-ui/compare/v1.18.1...v1.18.2) (2025-09-12)


### Bug Fixes

* instances can run scripts with a timeout ([#352](https://github.com/canonical/landscape-ui/issues/352)) ([895032f](https://github.com/canonical/landscape-ui/commit/895032f6473796264d1107781ed0ea18f8f8e29b))
* wsl profile expandable cells can open individually [LNDENG-3116] ([#351](https://github.com/canonical/landscape-ui/issues/351)) ([a86705b](https://github.com/canonical/landscape-ui/commit/a86705b112781b6283bd8910949ee1d37ae6efd5))

## [1.18.1](https://github.com/canonical/landscape-ui/compare/v1.18.0...v1.18.1) (2025-09-03)


### Bug Fixes

* remove autoinstall file field from employees ([#344](https://github.com/canonical/landscape-ui/issues/344)) ([27d6ef5](https://github.com/canonical/landscape-ui/commit/27d6ef56018a32c54230036b016d43a2b55cb507))

# [1.18.0](https://github.com/canonical/landscape-ui/compare/v1.17.0...v1.18.0) (2025-08-29)


### Bug Fixes

* disable root_only for instances ([#319](https://github.com/canonical/landscape-ui/issues/319)) ([1d4109e](https://github.com/canonical/landscape-ui/commit/1d4109e12c8c40388ebc5ef8b77ddb2f544619ab))
* submit button in multi select dropdown footer not working ([#327](https://github.com/canonical/landscape-ui/issues/327)) ([364f914](https://github.com/canonical/landscape-ui/commit/364f914f3832f0074b07c50bc207f5b75fe52012))


### Features

* add hostname and tags to instances list ([#333](https://github.com/canonical/landscape-ui/issues/333)) ([3d99f1b](https://github.com/canonical/landscape-ui/commit/3d99f1bafbd5c618481fd17fee27af546e861e3d))
* add profile links [LNDENG-2865] ([#309](https://github.com/canonical/landscape-ui/issues/309)) ([8238e8f](https://github.com/canonical/landscape-ui/commit/8238e8ff293963c36b9198be23bed050933ba8ce))

# [1.17.0](https://github.com/canonical/landscape-ui/compare/v1.16.0...v1.17.0) (2025-08-05)


### Bug Fixes

* show correct duplicates count along with pending instances ([#308](https://github.com/canonical/landscape-ui/issues/308)) ([239205b](https://github.com/canonical/landscape-ui/commit/239205ba2f0e7bf8e6971029ceca40e4230afaaf))
* show loading state while loading a page for the first time ([#312](https://github.com/canonical/landscape-ui/issues/312)) ([30cd296](https://github.com/canonical/landscape-ui/commit/30cd2969fb72140940a14b66004f5449ed182fc5))


### Features

* compliance checks for WSL profiles ([#285](https://github.com/canonical/landscape-ui/issues/285)) ([bdcaa0f](https://github.com/canonical/landscape-ui/commit/bdcaa0fc4d6214d0c00daf715a5ab8c337b7d086))
* implement attach page ([#300](https://github.com/canonical/landscape-ui/issues/300)) ([170576f](https://github.com/canonical/landscape-ui/commit/170576f45ba3d47ef94f27a9d4fed19b5111300a))
* make authentication experience changes ([#299](https://github.com/canonical/landscape-ui/issues/299)) ([9220dec](https://github.com/canonical/landscape-ui/commit/9220dec72e88f86ade707a65e7ff1863fb0bfd76))
* minor wsl changes ([#318](https://github.com/canonical/landscape-ui/issues/318)) ([ec6040f](https://github.com/canonical/landscape-ui/commit/ec6040feb2a90bc1b6da20f4030d15be3d6f581d))

# [1.16.0](https://github.com/canonical/landscape-ui/compare/v1.15.0...v1.16.0) (2025-07-22)


### Bug Fixes

* prevent api credentials page from going beyond the bottom ([dfce7ab](https://github.com/canonical/landscape-ui/commit/dfce7ab0f4926b392f821c0dc4843c00f56d9d48))
* provide correct 'copy_from' param when duplicating a package profile ([99420c8](https://github.com/canonical/landscape-ui/commit/99420c881e9610ef23d2574f8bfff64bb76df850))
* removal profiles and upgrade profiles can be edited [LNDENG-2858] ([#303](https://github.com/canonical/landscape-ui/issues/303)) ([771248b](https://github.com/canonical/landscape-ui/commit/771248b198f61945af1ff72592541f77f2b37c3c))


### Features

* use new endpoint for tags modal ([#298](https://github.com/canonical/landscape-ui/issues/298)) ([5e503c1](https://github.com/canonical/landscape-ui/commit/5e503c1055caa97d4698e5db11b76605d8e226ba))

# [1.15.0](https://github.com/canonical/landscape-ui/compare/v1.14.1...v1.15.0) (2025-07-21)


### Bug Fixes

* allow copy-and-paste in text confirmation modals ([#302](https://github.com/canonical/landscape-ui/issues/302)) ([5fc76ff](https://github.com/canonical/landscape-ui/commit/5fc76ff6bd75c673adc90280da84f98ce767ea1b))
* remove extra security profile api call ([#296](https://github.com/canonical/landscape-ui/issues/296)) ([5c57469](https://github.com/canonical/landscape-ui/commit/5c574697e75b37b8e02728e90593c71f57045f30))
* show scripts warning ([#293](https://github.com/canonical/landscape-ui/issues/293)) ([3ae8b19](https://github.com/canonical/landscape-ui/commit/3ae8b1964b0ab705ffcade72280912ae72e3e261))


### Features

* add dark mode ([#297](https://github.com/canonical/landscape-ui/issues/297)) ([7b584ef](https://github.com/canonical/landscape-ui/commit/7b584ef12dccb258b224a6dce10ca5058de245c3))
* add disa stig consent banner when enabled ([#295](https://github.com/canonical/landscape-ui/issues/295)) ([455e3eb](https://github.com/canonical/landscape-ui/commit/455e3ebdff6ffefc3ede58c35e538ff9c5400c58))
* add support provider login page ([#294](https://github.com/canonical/landscape-ui/issues/294)) ([527292e](https://github.com/canonical/landscape-ui/commit/527292e671deb911b440acaf00b2d06cf7c730a9))

## [1.14.1](https://github.com/canonical/landscape-ui/compare/v1.14.0...v1.14.1) (2025-07-01)


### Bug Fixes

* show scripts warning ([#293](https://github.com/canonical/landscape-ui/issues/293)) ([6a96a14](https://github.com/canonical/landscape-ui/commit/6a96a141320b2dd95a32a7fe0291ddf11a7336b3))

# [1.14.0](https://github.com/canonical/landscape-dashboard/compare/v1.13.2...v1.14.0) (2025-06-19)


### Bug Fixes

* make instance table filters responsive ([#283](https://github.com/canonical/landscape-dashboard/issues/283)) ([9996c1e](https://github.com/canonical/landscape-dashboard/commit/9996c1e5decd8b9f6280095039d2bf834399377c))
* script profile forms can show errors ([#282](https://github.com/canonical/landscape-dashboard/issues/282)) ([f01b673](https://github.com/canonical/landscape-dashboard/commit/f01b67312523a6adfaf0e96c7bd1e985b222a314))


### Features

* add associated instances links for profiles ([#281](https://github.com/canonical/landscape-dashboard/issues/281)) ([2d1be1b](https://github.com/canonical/landscape-dashboard/commit/2d1be1bade6e6c9c0c34167abd3fa174944e9a7a))

## [1.13.2](https://github.com/canonical/landscape-dashboard/compare/v1.13.1...v1.13.2) (2025-06-16)


### Bug Fixes

* add missing toast notifications, add actions to activities panel ([#265](https://github.com/canonical/landscape-dashboard/issues/265)) ([77d2ffa](https://github.com/canonical/landscape-dashboard/commit/77d2ffa8c8ae38dc56d379c7271309d3473181df))
* align custom table filters action functionalities ([#257](https://github.com/canonical/landscape-dashboard/issues/257)) ([91fe46a](https://github.com/canonical/landscape-dashboard/commit/91fe46a20df71741ab2fa873e567d8d5e1952371))
* allow empty array params in legacy API ([4d28411](https://github.com/canonical/landscape-dashboard/commit/4d28411b33985fbcd521bcec0efb58a3b5f928db))
* applying monospacing to table column dates ([#269](https://github.com/canonical/landscape-dashboard/issues/269)) ([1c7b748](https://github.com/canonical/landscape-dashboard/commit/1c7b7480973d03013ffc979aea3ce44f003c92af))
* change instance tabs depending on distributor [LNDENG-2513] ([#272](https://github.com/canonical/landscape-dashboard/issues/272)) ([4ec5881](https://github.com/canonical/landscape-dashboard/commit/4ec5881440eabcbafce78ac7c3c681197ceccf34))
* clear selection on filter change ([#271](https://github.com/canonical/landscape-dashboard/issues/271)) ([ab8602b](https://github.com/canonical/landscape-dashboard/commit/ab8602b15337cbf9549c9b90aa45fec797ebb5f4))
* close single filter when clicking any option ([e50c565](https://github.com/canonical/landscape-dashboard/commit/e50c565715bdb3d3c1427361d5939257eb783933))
* disable invalid activity actions ([#248](https://github.com/canonical/landscape-dashboard/issues/248)) ([6ee0fa9](https://github.com/canonical/landscape-dashboard/commit/6ee0fa9b4a31e6cdecef0b681f15e0fdd7216eac))
* invalid livepatch expiry date ([#267](https://github.com/canonical/landscape-dashboard/issues/267)) ([e60eecc](https://github.com/canonical/landscape-dashboard/commit/e60eecc4886ecfc2399ef32d63475cf678e4ad2c))
* last audit's passrate bar ([#266](https://github.com/canonical/landscape-dashboard/issues/266)) ([11a5c72](https://github.com/canonical/landscape-dashboard/commit/11a5c724e94b04e061c4dd5735747b3a97af9f67))
* make tables responsive ([#280](https://github.com/canonical/landscape-dashboard/issues/280)) ([89ea1d9](https://github.com/canonical/landscape-dashboard/commit/89ea1d9db8541220b1435448891b44f2ccbb7a11))
* make tags cell expandable for each profile ([#261](https://github.com/canonical/landscape-dashboard/issues/261)) ([89c8ae1](https://github.com/canonical/landscape-dashboard/commit/89c8ae1eb031b2a8d6237dfe40229aed8d80612d))
* overview buttons ([#255](https://github.com/canonical/landscape-dashboard/issues/255)) ([7925995](https://github.com/canonical/landscape-dashboard/commit/7925995f5e722254984015e68b9d58b2f654c374))
* remove errors when logging in ([#246](https://github.com/canonical/landscape-dashboard/issues/246)) ([0b34ab8](https://github.com/canonical/landscape-dashboard/commit/0b34ab8a1cb2a925c7465aac8342a78dde319d8b))
* responsive issues with button groups, sidebar and overview page ([#277](https://github.com/canonical/landscape-dashboard/issues/277)) ([6eee676](https://github.com/canonical/landscape-dashboard/commit/6eee676be8cd41f67683a822e7ce9d3d210607b9))
* set minimum interval for security profile ([#274](https://github.com/canonical/landscape-dashboard/issues/274)) ([ba8107b](https://github.com/canonical/landscape-dashboard/commit/ba8107b06b72f631d68cc8a565de6d3ffd1d675c))
* show correct status for archived instances ([#247](https://github.com/canonical/landscape-dashboard/issues/247)) ([d9b7251](https://github.com/canonical/landscape-dashboard/commit/d9b7251c257fa015367c6748a9b50648b7ccd6cb))
* show Identity Providers in sidebar when OIDC is available ([4bfa6de](https://github.com/canonical/landscape-dashboard/commit/4bfa6dee96ca1220f7367a031a7bc7d264c95134))
* truncated cell shows count when it shouldn't, adjust truncated info item ([#270](https://github.com/canonical/landscape-dashboard/issues/270)) ([81ce636](https://github.com/canonical/landscape-dashboard/commit/81ce6365de52f8578ba560adaca768394bdb989d))
* wrong ubuntu pro info date showing on non-ubuntu linux instances ([#275](https://github.com/canonical/landscape-dashboard/issues/275)) ([13e091b](https://github.com/canonical/landscape-dashboard/commit/13e091bab316adcb0fc872ad00e090397faf9ba7))

## [1.13.1](https://github.com/canonical/landscape-dashboard/compare/v1.13.0...v1.13.1) (2025-05-15)


### Bug Fixes

* add empty state to instance hardware panel ([55fbf2d](https://github.com/canonical/landscape-dashboard/commit/55fbf2d5cb9d16bf640dc5a964f4b892bb482eb9))
* make forms in modals submittable by pressing enter ([c6e6c96](https://github.com/canonical/landscape-dashboard/commit/c6e6c96e042f4747c91b308045c969ea90ea5c44))
* remove access group select, filter by access group ([#241](https://github.com/canonical/landscape-dashboard/issues/241)) ([cdf185e](https://github.com/canonical/landscape-dashboard/commit/cdf185e8fc9118d6377fd1a21f5356ba7f587ae0))
* restore APT sources for SaaS environment ([da81756](https://github.com/canonical/landscape-dashboard/commit/da81756b1188cdd82662b1c75e83e9a1c27590bd))
* security profile audits ([43eaf7b](https://github.com/canonical/landscape-dashboard/commit/43eaf7b22cda63bb09833188aaff959204446f44))
* security profile time zones and schedule, extra info in requests, add tests ([4679e89](https://github.com/canonical/landscape-dashboard/commit/4679e89786b9a9473876ce341bf428c606a90017))

# [1.13.0](https://github.com/canonical/landscape-dashboard/compare/v1.12.5...v1.13.0) (2025-04-29)


### Bug Fixes

* adding contextual menu to Scripts ([#215](https://github.com/canonical/landscape-dashboard/issues/215)) ([967ef4a](https://github.com/canonical/landscape-dashboard/commit/967ef4aa3f59403132d96fd1d7808e23810000f6))
* google auth provider icon ([1ba2a4b](https://github.com/canonical/landscape-dashboard/commit/1ba2a4bb910e17a228d176efba16e5864a2ea70c))
* move security issues table pagination to bottom ([#231](https://github.com/canonical/landscape-dashboard/issues/231)) ([6c608b6](https://github.com/canonical/landscape-dashboard/commit/6c608b6e467788115ef34d13667e5613ebc0623c))
* production bug during login ([51e64ab](https://github.com/canonical/landscape-dashboard/commit/51e64abce6aa8ef8a9d261f219b15cf30665c592))
* redirect on refresh ([#210](https://github.com/canonical/landscape-dashboard/issues/210)) ([ea42ad8](https://github.com/canonical/landscape-dashboard/commit/ea42ad86ceea64828f4a79215dca0ba18f21b4ae))
* upgrade and downgrade kernel forms not scheduling correctly ([79b1f85](https://github.com/canonical/landscape-dashboard/commit/79b1f85b9fdc951e1f97079643f32b5abd9d3bbb))


### Features

* add archived status in instances page ([bca548a](https://github.com/canonical/landscape-dashboard/commit/bca548adb11d3fe690aefad7d5f52270e1757169))
* add employees page; add sanitize action to single instance; add identity issuers ([96a9275](https://github.com/canonical/landscape-dashboard/commit/96a9275859b008743ec318e6f57a0c74660dbc26))
* add reboot profiles ([#102](https://github.com/canonical/landscape-dashboard/issues/102)) ([c437490](https://github.com/canonical/landscape-dashboard/commit/c4374903c7356b8120559d3c26713aecb8ac10f7))
* add security profiles ([a5e77a2](https://github.com/canonical/landscape-dashboard/commit/a5e77a2de26c0bce4106c9c3e5d204cb3a1e34c6))
* implement event based script execution ([9067514](https://github.com/canonical/landscape-dashboard/commit/90675142c11409616ee25c5fd82d9a886f28b542))
* implement feature availability checks to trigger some UI elements visibility ([614e98b](https://github.com/canonical/landscape-dashboard/commit/614e98bdb777e38a6bafbe5d68a0c748feaac998))
* remove sentry plugin ([5d7f700](https://github.com/canonical/landscape-dashboard/commit/5d7f70068665d097b2d74bc54ae395deb8ce4198))

## [1.12.5](https://github.com/canonical/landscape-dashboard/compare/v1.12.4...v1.12.5) (2025-03-05)


### Bug Fixes

* diff pull pocket crash ([#199](https://github.com/canonical/landscape-dashboard/issues/199)) ([6bb4076](https://github.com/canonical/landscape-dashboard/commit/6bb4076ef46875e82b7fc374d43124111e9129e9))
* make apt sources pages available for self-hosted env only ([27ac98f](https://github.com/canonical/landscape-dashboard/commit/27ac98f6ee783f4915cb10f3be10ee8f56fc2572))
* make apt sources pages available for self-hosted env only ([#201](https://github.com/canonical/landscape-dashboard/issues/201)) ([bfb8b30](https://github.com/canonical/landscape-dashboard/commit/bfb8b3008e20bd3184d0af2ad9c4ee60712cd469))

## [1.12.4](https://github.com/canonical/landscape-dashboard/compare/v1.12.3...v1.12.4) (2025-02-12)


### Bug Fixes

* enable instance upgrades button without upgrade count ([#188](https://github.com/canonical/landscape-dashboard/issues/188)) ([0f7a8b9](https://github.com/canonical/landscape-dashboard/commit/0f7a8b9ec13def86a261fc23f300812b9e7fbb21))
* prevent page from crashing when subdomain account is default one ([b74b8a9](https://github.com/canonical/landscape-dashboard/commit/b74b8a90cd75ddde215bffe12b7d2afc515fd381))

## [1.12.3](https://github.com/canonical/landscape-dashboard/compare/v1.12.2...v1.12.3) (2025-02-06)


### Bug Fixes

* display all instance packages ([#185](https://github.com/canonical/landscape-dashboard/issues/185)) ([58789e2](https://github.com/canonical/landscape-dashboard/commit/58789e203458a5cbaeb26ee2cecaafd16d89f07c))

## [1.12.2](https://github.com/canonical/landscape-dashboard/compare/v1.12.1...v1.12.2) (2025-02-05)


### Bug Fixes

* table pagination disappearing briefly when going to next page on instances page ([c92e7db](https://github.com/canonical/landscape-dashboard/commit/c92e7dba6eb488f858965c7e293acedbcd801788))

## [1.12.1](https://github.com/canonical/landscape-dashboard/compare/v1.12.0...v1.12.1) (2025-02-05)


### Bug Fixes

* activities page header help icon misalignment ([#181](https://github.com/canonical/landscape-dashboard/issues/181)) ([ee9c985](https://github.com/canonical/landscape-dashboard/commit/ee9c98544b4de37f198e80503687dd946005d3fc))
* remove instance upgrades column ([#183](https://github.com/canonical/landscape-dashboard/issues/183)) ([807ff6c](https://github.com/canonical/landscape-dashboard/commit/807ff6cd3b844838d300a171bdb9fd0b6970fcbf))
* show features for ubuntu core instances ([#182](https://github.com/canonical/landscape-dashboard/issues/182)) ([c2c156f](https://github.com/canonical/landscape-dashboard/commit/c2c156fd9035dbbf83075343e96612eb37a57dbf))

# [1.12.0](https://github.com/canonical/landscape-dashboard/compare/v1.11.1...v1.12.0) (2025-02-03)


### Bug Fixes

* change events days filter to display label, remove events table sorting, change "events log message" to "message" ([7d02a6b](https://github.com/canonical/landscape-dashboard/commit/7d02a6bc7b32067c33ff1c50b31569eacc29af8a))
* disable option to run scripts on windows instances ([#152](https://github.com/canonical/landscape-dashboard/issues/152)) ([e3dae02](https://github.com/canonical/landscape-dashboard/commit/e3dae02be0936d78b2d1f5353ad1bda9b71d4856))
* improve page number input validation ([#175](https://github.com/canonical/landscape-dashboard/issues/175)) ([1272a8a](https://github.com/canonical/landscape-dashboard/commit/1272a8a6ff4b356cc453c975d07e6011221fcaf2))
* modal closing when trying to remove saved search ([cd98b10](https://github.com/canonical/landscape-dashboard/commit/cd98b105a3a7a481cba37b46be9db426e01ec393))
* prevent double redirection while signing in ([e90e0f1](https://github.com/canonical/landscape-dashboard/commit/e90e0f18011100aa0e8de087799a035c2aa86bb6))
* remove '\r' characters from script code if present ([#167](https://github.com/canonical/landscape-dashboard/issues/167)) ([b4314c4](https://github.com/canonical/landscape-dashboard/commit/b4314c4425689476d2e29e7b6388c2676f8c6922))


### Features

* add ability to assign tags to the selected instances ([#166](https://github.com/canonical/landscape-dashboard/issues/166)) ([c95e517](https://github.com/canonical/landscape-dashboard/commit/c95e517dd26909ba19a9edb20c18d32d6c3d0ae3))
* add error boundaries, connect Sentry service ([a6fd328](https://github.com/canonical/landscape-dashboard/commit/a6fd3287e21a2fba8cdc1f87f3964194e9c77bb8))
* add search chip to all pages with search, add query param validation ([9d77f75](https://github.com/canonical/landscape-dashboard/commit/9d77f75fa8744eeeb5b4fc647b9736039f9f8747))
* add table sorting to url ([15d094f](https://github.com/canonical/landscape-dashboard/commit/15d094fb69b6309980d59d8fb367bd9a821a8264))

## [1.11.1](https://github.com/canonical/landscape-dashboard/compare/v1.11.0...v1.11.1) (2025-01-07)


### Bug Fixes

* update react-components to 1.7.3 ([#153](https://github.com/canonical/landscape-dashboard/issues/153)) ([88b14fd](https://github.com/canonical/landscape-dashboard/commit/88b14fdf969651756c34c7fba6503a77a49afffd))

# [1.11.0](https://github.com/canonical/landscape-dashboard/compare/v1.10.0...v1.11.0) (2024-12-16)


### Bug Fixes

* add overview page lazy queries ([4375ebd](https://github.com/canonical/landscape-dashboard/commit/4375ebd33692ee736d5069ee76023c58c3a799ab))
* broken link in alerts notification page ([2b9504f](https://github.com/canonical/landscape-dashboard/commit/2b9504f02ed4f4ab21ad038af087d0011be2e5ea))
* change HTTP method to change organisation preferences ([868a812](https://github.com/canonical/landscape-dashboard/commit/868a812f9f35ceedfc7052b242cb5bd3dedd808f))
* remove access group dropdown from edit package profile form ([#155](https://github.com/canonical/landscape-dashboard/issues/155)) ([053e5b4](https://github.com/canonical/landscape-dashboard/commit/053e5b444cca5e6fb583e35bdc1045656e832067))
* show empty cell in activity table when activity has no related instance ([23ae288](https://github.com/canonical/landscape-dashboard/commit/23ae2888d8d17b3c3e6a174796fb4b3aaef5ecf6))
* unify empty state in profiles empty state ([5845267](https://github.com/canonical/landscape-dashboard/commit/584526757f52a7051a4a398290127e2bcdcb8796))


### Features

* add instances column to access groups ([#137](https://github.com/canonical/landscape-dashboard/issues/137)) ([9632989](https://github.com/canonical/landscape-dashboard/commit/96329896fb79bda873e5773b94afa3c77b7e8021))
* change event log page filter ([#139](https://github.com/canonical/landscape-dashboard/issues/139)) ([ace8ab6](https://github.com/canonical/landscape-dashboard/commit/ace8ab602c4cde7952a9f5108fedd11f75c2df37))
* hide 'View report' button on instances page ([2d762ad](https://github.com/canonical/landscape-dashboard/commit/2d762adeca680e30cb8974db5700af70da83a690))
* show organisation label instead of switch if user has only one ([#147](https://github.com/canonical/landscape-dashboard/issues/147)) ([0539efa](https://github.com/canonical/landscape-dashboard/commit/0539efac3190a831a2646d95211bbf7ff0d3f6cb))

# [1.10.0](https://github.com/canonical/landscape-dashboard/compare/v1.9.1...v1.10.0) (2024-12-05)


### Bug Fixes

* add loading state during first render ([5928f61](https://github.com/canonical/landscape-dashboard/commit/5928f61bb7357617d28a1fee40e8861142464351))
* instance distribution info can be null ([#142](https://github.com/canonical/landscape-dashboard/issues/142)) ([8536044](https://github.com/canonical/landscape-dashboard/commit/853604488bbce947b7ef80f25a56797066f19a9b))


### Features

* add search as a filter chip ([e6c118c](https://github.com/canonical/landscape-dashboard/commit/e6c118c501630f7149adadf27fcdd496e77d3f67))
* add welcome popup and info badge into sidebar ([#144](https://github.com/canonical/landscape-dashboard/issues/144)) ([0115e73](https://github.com/canonical/landscape-dashboard/commit/0115e7377459d6d7a5549ce29645dcd9a4bd281c))

## [1.9.1](https://github.com/canonical/landscape-dashboard/compare/v1.9.0...v1.9.1) (2024-12-02)


### Bug Fixes

* add component to render while redirecting ([89c8640](https://github.com/canonical/landscape-dashboard/commit/89c86409d42070dfdd61f44c519eee88e3d12f1a))

# [1.9.0](https://github.com/canonical/landscape-dashboard/compare/v1.8.1...v1.9.0) (2024-11-25)


### Bug Fixes

* change instance column filter ([f81e6b8](https://github.com/canonical/landscape-dashboard/commit/f81e6b822e6b40f11938b35fd57753eb241b5a0e))
* encode redirection path URL param ([2f31515](https://github.com/canonical/landscape-dashboard/commit/2f31515cd4b22bc0fb17cf567fe63e7c3683072f))


### Features

* add ability to assign access group for multiple instances ([#138](https://github.com/canonical/landscape-dashboard/issues/138)) ([a899f6d](https://github.com/canonical/landscape-dashboard/commit/a899f6d0a43007cff190d5e1fe63d46f3660f03e))
* add activities page filters ([#132](https://github.com/canonical/landscape-dashboard/issues/132)) ([e38c721](https://github.com/canonical/landscape-dashboard/commit/e38c721efadd136f300cc77e6bf4bf2a4161f6d3))
* add version number to sidebar ([7de1392](https://github.com/canonical/landscape-dashboard/commit/7de1392de85b148a16af0fa68a2c4b071395e6d0))

## [1.8.1](https://github.com/canonical/landscape-dashboard/compare/v1.8.0...v1.8.1) (2024-11-20)


### Bug Fixes

* add default supported provider ([aaece65](https://github.com/canonical/landscape-dashboard/commit/aaece65773c0337076ff610dd59460513b31fa2a))
* add environment context loading state ([62263fd](https://github.com/canonical/landscape-dashboard/commit/62263fd4a3b2d5ba53b6573bfa954bf1b7704550))
* kernel tab page crash for machines with no cve fixes, improve livepatch coverage info text ([c87d1d8](https://github.com/canonical/landscape-dashboard/commit/c87d1d8c85d4cea5dba573554e17cdfeb3cf83f9))

# [1.8.0](https://github.com/canonical/landscape-dashboard/compare/v1.7.6...v1.8.0) (2024-11-12)


### Features

* enable repository profiles, GPG keys and APT sources for SaaS ([b8ff2b1](https://github.com/canonical/landscape-dashboard/commit/b8ff2b1f6bbdc79d091ac73cdd4e91dc540ebef3))

## [1.7.6](https://github.com/canonical/landscape-dashboard/compare/v1.7.5...v1.7.6) (2024-11-08)


### Bug Fixes

* get instance OS from distribution info property ([cb4eedb](https://github.com/canonical/landscape-dashboard/commit/cb4eedb302a403d6d670bd174d2ffb0398d443da))
* show wsl profiles for self hosted only ([#130](https://github.com/canonical/landscape-dashboard/issues/130)) ([8bbf5f6](https://github.com/canonical/landscape-dashboard/commit/8bbf5f69f838bdfe2429ca5b687a1749adbf7ee5))

## [1.7.5](https://github.com/canonical/landscape-dashboard/compare/v1.7.4...v1.7.5) (2024-11-05)


### Bug Fixes

* update support link ([2d36c12](https://github.com/canonical/landscape-dashboard/commit/2d36c12c9fc4268497fc84d420a92b63b0671e96))

## [1.7.4](https://github.com/canonical/landscape-dashboard/compare/v1.7.3...v1.7.4) (2024-11-01)


### Bug Fixes

* handle request params for the old fetch if user is not presented ([c021434](https://github.com/canonical/landscape-dashboard/commit/c02143427304f77febad9cbacf65329aefac68ee))

## [1.7.3](https://github.com/canonical/landscape-dashboard/compare/v1.7.2...v1.7.3) (2024-10-31)


### Bug Fixes

* change link component import in alert notifications ([#125](https://github.com/canonical/landscape-dashboard/issues/125)) ([13726aa](https://github.com/canonical/landscape-dashboard/commit/13726aa8d2903e09a96cdaafffb156a81642769c))

## [1.7.2](https://github.com/canonical/landscape-dashboard/compare/v1.7.1...v1.7.2) (2024-10-30)


### Bug Fixes

* available package version not showing in package install form ([#124](https://github.com/canonical/landscape-dashboard/issues/124)) ([092fee0](https://github.com/canonical/landscape-dashboard/commit/092fee0abbc1cb9feb8d5383ab17417a84522b69))
* show 'no login methods' only when appropriate ([a1d4417](https://github.com/canonical/landscape-dashboard/commit/a1d4417bbfdf1638b0f914cd679d992640346341))

## [1.7.1](https://github.com/canonical/landscape-dashboard/compare/v1.7.0...v1.7.1) (2024-10-29)


### Bug Fixes

* allow selecting public GPG keys when adding a new APT source ([2b6a979](https://github.com/canonical/landscape-dashboard/commit/2b6a979c5c083263b240de023cf446d7be366494))
* kernel panel error when kernel status is undefined ([#123](https://github.com/canonical/landscape-dashboard/issues/123)) ([5ee63b4](https://github.com/canonical/landscape-dashboard/commit/5ee63b47410cb7e3d9fc1c5da9e6e8320f320c7b))

# [1.7.0](https://github.com/canonical/landscape-dashboard/compare/v1.6.0...v1.7.0) (2024-10-24)


### Bug Fixes

* add Kernel tab title and border above table section ([#122](https://github.com/canonical/landscape-dashboard/issues/122)) ([9bffb93](https://github.com/canonical/landscape-dashboard/commit/9bffb93b60f64659df9379f9049db38000fe444d))


### Features

* add endpoint to get auth state using http cookie, drop local storage using to store auth user ([eebf9db](https://github.com/canonical/landscape-dashboard/commit/eebf9dbb4895523ccbb2899077f39b4f0479fd11))

# [1.6.0](https://github.com/canonical/landscape-dashboard/compare/v1.5.0...v1.6.0) (2024-10-23)


### Bug Fixes

* change sign in form identity validation ([24f60ab](https://github.com/canonical/landscape-dashboard/commit/24f60aba52067c128ed631611afd91e543440fd0))
* handle trailing slash in root path, change default page redirect after signing in ([e8ac8e3](https://github.com/canonical/landscape-dashboard/commit/e8ac8e309cab6334f3f1d238cc1e0ab10079f484))


### Features

* add badge to Kernel tab ([#120](https://github.com/canonical/landscape-dashboard/issues/120)) ([103b45d](https://github.com/canonical/landscape-dashboard/commit/103b45dc54f88571262c0796981cedec1b8dd5c1))
* add standalone OIDC ([00ddfd6](https://github.com/canonical/landscape-dashboard/commit/00ddfd6ed3387332488e229350f3d90648593006))

# [1.5.0](https://github.com/canonical/landscape-dashboard/compare/v1.4.3...v1.5.0) (2024-10-15)


### Bug Fixes

* remove sign in form email validation, rename 'email' field into 'identity' ([9e529f9](https://github.com/canonical/landscape-dashboard/commit/9e529f975fb2da2f28caab6a13a48fdf74d43ddc))


### Features

* add availability zones to instances; change instance filters layout ([#104](https://github.com/canonical/landscape-dashboard/issues/104)) ([b2a8e1d](https://github.com/canonical/landscape-dashboard/commit/b2a8e1d3c36dac9bdb3ba9ea459d6b8b2c01625e))
* add dev PPA build to build workflow ([#109](https://github.com/canonical/landscape-dashboard/issues/109)) ([75af5f9](https://github.com/canonical/landscape-dashboard/commit/75af5f95c7b00670827a4f7f443bccad757b01fb))
* add Kernel tab in single instance view ([5244f93](https://github.com/canonical/landscape-dashboard/commit/5244f93b72dc91a48d9e98af6ee7e1261c70b3ed))

## [1.4.3](https://github.com/canonical/landscape-dashboard/compare/v1.4.2...v1.4.3) (2024-10-10)


### Bug Fixes

* close modal window after accepting or rejecting pending instances, style: change auth template styles ([e96df23](https://github.com/canonical/landscape-dashboard/commit/e96df232e078a08d2ed94b81b6f8063d31a8b2ab))

## [1.4.2](https://github.com/canonical/landscape-dashboard/compare/v1.4.1...v1.4.2) (2024-10-08)


### Bug Fixes

* repository profile showing for saas version ([9f8e205](https://github.com/canonical/landscape-dashboard/commit/9f8e205d7f2f2977dedcf556a165b395165183f4))

## [1.4.1](https://github.com/canonical/landscape-dashboard/compare/v1.4.0...v1.4.1) (2024-10-08)


### Bug Fixes

* secondary navigation not appearing for account settings ([846215a](https://github.com/canonical/landscape-dashboard/commit/846215ae426fd49baff64a76d574fbe61860491d))

# [1.4.0](https://github.com/canonical/landscape-dashboard/compare/v1.3.0...v1.4.0) (2024-10-07)


### Features

* add custom SSO providers: Okta and Ubuntu One ([03437ce](https://github.com/canonical/landscape-dashboard/commit/03437ce7bac8e055f848062251b19884f39a2930))

# [1.3.0](https://github.com/canonical/landscape-dashboard/compare/v1.2.1...v1.3.0) (2024-10-03)


### Bug Fixes

* use default icon for unknown alert type ([901e6b7](https://github.com/canonical/landscape-dashboard/commit/901e6b775b3c06cb77ad70455b575354b6921d5b))


### Features

* add new child instance alert ([5b2342b](https://github.com/canonical/landscape-dashboard/commit/5b2342b4b2004da55fdf1036a0dbbeef5e06c03a))

## [1.2.1](https://github.com/canonical/landscape-dashboard/compare/v1.2.0...v1.2.1) (2024-09-27)


### Bug Fixes

* bug causing switching organisations not to work ([89728bd](https://github.com/canonical/landscape-dashboard/commit/89728bdf2df276f4a7b6604f751b856e74fa0820))

# [1.2.0](https://github.com/canonical/landscape-dashboard/compare/v1.1.0...v1.2.0) (2024-09-23)


### Bug Fixes

* show "Reboot recommended" instance status correctly ([4c12910](https://github.com/canonical/landscape-dashboard/commit/4c12910eecf1e424e4b8565055b7699f9f138c84))


### Features

* implement WSL profiles page ([#108](https://github.com/canonical/landscape-dashboard/issues/108)) ([9336864](https://github.com/canonical/landscape-dashboard/commit/93368642f6b2e7226dff23a2a68e353a7378a2c5))

# [1.1.0](https://github.com/canonical/landscape-dashboard/compare/v1.0.0...v1.1.0) (2024-09-10)


### Features

* add changelog ([54cfcb2](https://github.com/canonical/landscape-dashboard/commit/54cfcb2b07b2dfae22ab07724c16ba7878a6924d))
