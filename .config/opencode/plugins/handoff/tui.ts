import { Plugin } from "@opencode/plugin/tui"

export default Plugin.define({
  id: "handoff.tui",
  setup(context) {
    return context.data.on("session.created", (event) => {
      if (event.data.metadata?.handoff !== "implementer") return

      const sessionID = event.data.sessionID
      void context.data.session
        .sync(sessionID)
        .catch(() => undefined)
        .then(() => {
          context.ui.router.navigate({ type: "session", sessionID })
          if (context.ui.tabs.enabled()) {
            context.ui.tabs.focus(sessionID)
          }
        })
    })
  },
})
