# Final local acceptance checks

- Sign in and submit a clearly marked synthetic report, with a photo if desired. Refresh and check persistence.
- Analyze two differently worded descriptions for a nearby existing hazard. Verify MiniLM is shown, then group the reports and check the counts.
- Create three DISTINCT synthetic incidents within 500 m; verify the hotspot overlay appears. Resolve the test incidents afterward. DBSCAN counts incidents, not supporting reports.
- Sign in with a second account; confirm another user's incident once. Verify the confirmation count and that the original reporter cannot self-confirm. Confirm that only the original reporter can resolve.
- Open Nearby alerts; verify active reports within 2 km of the displayed location. Browser GPS may require localhost or HTTPS; fallback is city centre, not actual device location. No background push notifications.
- Filter City Pulse by locality and category; verify counts and data-derived briefing. Briefing is deterministic, not LLM-generated.
- Plan route with searched places and with map pins. Compare actual routes and hazard warnings; absence of reports is not a guarantee of safety. If geocoding is unavailable, use map pins.
- Open an incident as its original reporter, mark resolved and verify it disappears from active map, alert and route results after refreshing. Resolve all synthetic reports before a public demonstration of live data. This does not delete underlying database records.
- Check narrow mobile viewport, sign out, and run `npm run build` and `npm audit`. Do not force-update dependencies without checking compatibility. The known Next.js/PostCSS security findings must be addressed before public exposure.

This package is a local academic MVP, not an emergency dispatch system. Models and thresholds have not been validated on real-world labelled data. Live service calls and the production build must be checked in the user's environment.
- Verify top navigation, hamburger menu, both themes, mobile tabs and report modal. Check that dark/light preference survives reload. Confirm displayed counts are based on the current filters and no fictitious sensor/traffic metrics appear.
- Verify selecting either returned route highlights its geometry, with other routes shown dashed. Check Swap and Reset, and place search with the existing ORS key.
