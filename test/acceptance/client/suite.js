// The acceptance walks of mr-home (./moq accept mr-home), against a server with the people of test/acceptance/JonesHousehold.spec.js,
// JonesBothSuites.spec.js and MediaReaders.spec.js; the mails are kept in memory for a walk to read. CC0.
suite(["ChildAccountWalk", "HomeOnlyWalk", "DualSuiteWalk", "TwoTabsWalk", "ChangedMeanwhile", "MediaReaderWalk", "MediaProgressWalk"], {server: {components: ["mr-home"], specs: ["JonesHousehold", "JonesBothSuites", "MediaReaders"], properties: {moqui_conf__email_client__capture_sends: "true"}}})
