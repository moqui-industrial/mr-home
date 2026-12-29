// Where the words of a chat room or a call go when agents and captions may be there (plan/design-core-apps.md §11.2): to the models that are
// bound now, on this server or at a company, which is named. Asked of the bindings, and nothing is sent to a model. CC0 plus patent grant.
const {find, one, unique} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")

// The name of an endpoint as a person knows it: its description and host, else what there is
const hostOf = url => /^https?:\/\/(?:[^/?#@]*@)?([^/:?#]+)/i.exec(String(url || ""))?.[1] || null
const named = (name, url, id) => (name && hostOf(url) ? name + " (" + hostOf(url) + ")" : name || hostOf(url) || id)
const confOf = (kind, id, field) => ec.factory.getConfValue("llm-facade/" + kind + "[" + id + "]@" + field)
function endpointName(llmEndpointId) {
    const row = one("moqui.llm.LlmEndpoint", {llmEndpointId})
    return named(row?.description, row ? row.baseUrl : confOf("endpoint", llmEndpointId, "url"), llmEndpointId)
}
// The place of the model that a feature or a tier has now: null for one of this server, undefined where none can answer
function ofChat(options) {
    try {
        const {modelId, isLocal} = ec.llm.estimate(options)
        if (isLocal) return null
        return endpointName(one("moqui.llm.LlmModel", {modelId})?.llmEndpointId || confOf("model", modelId, "endpoint"))
    } catch (error) {
        ec.logger.debug("No model for " + JSON.stringify(options) + ": " + error)
        return undefined
    }
}
function ofCaptions() {
    const {available, local, providerLabel} =
        ec.service
            .sync()
            .name("org.moqui.call.SpeechServices.get#SpeechProvider")
            .parameters({feature: "transcribe-live"})
            .disableAuthz()
            .call() || {}
    if (!available) return undefined
    // the label is "endpoint (model)"
    return local ? null : endpointName(String(providerLabel).split(" (")[0])
}
// {isHere, outsideList}: whether a model of this server is among them, and the names of the others. Neither where no model is set up.
function places() {
    if (!ec.factory.hasFeature("llm") || !ec.llm.isEnabled()) return {isHere: false, outsideList: []}
    const members = Array.from(
        find("moqui.agent.AgentDefinition").condition("chatUserId", "is-not-null", null).disableAuthz().list()
    ).filter(row => row.disabled !== "Y")
    const remote = members
        .filter(row => row.remoteEndpointId)
        .map(row => {
            const endpoint = one("moqui.agent.AgentRemoteEndpoint", {remoteEndpointId: row.remoteEndpointId})
            return named(row.agentName, endpoint?.url, row.agentId)
        })
    const own = members
        .filter(row => !row.remoteEndpointId)
        .map(({featureId, tier, localOnly}) =>
            ofChat({feature: featureId || (tier ? null : "assist"), tier: tier || null, localOnly: localOnly === "Y"})
        )
    const all = [ofCaptions(), ofChat({feature: "assist"}), ofChat({feature: "summarize"}), ...own, ...remote]
    return {isHere: all.includes(null), outsideList: unique(all.filter(Boolean)).sort()}
}

;({places})
