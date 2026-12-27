import { Plugin } from "@opencode/plugin/tui"

function trimPath(value: string) {
  return value.replace(/[\\/]+$/, "")
}

export default Plugin.define({
  id: "handoff.tui",
  setup(context) {
    const viewing = (parentID: string) => {
      const route = context.ui.router.current()
      return route.type === "session" && route.sessionID === parentID
    }

    return context.data.on("session.created", (event) => {
      if (event.data.metadata?.handoff !== "implementer") return

      const parentID = event.data.metadata?.handoffParent
      if (typeof parentID !== "string") return

      const sessionID = event.data.sessionID
      if (!viewing(parentID)) return

      void context.data.session
        .sync(sessionID)
        .catch(() => undefined)
        .then(() => {
          if (!viewing(parentID)) return

          const parentDir =
            context.data.session.get(parentID)?.location.directory ?? context.location.directory
          const sessionDir = event.data.location.directory
          const sameLocation = trimPath(parentDir) === trimPath(sessionDir)

          if (!sameLocation && context.ui.tabs.enabled()) {
            context.ui.tabs.open(sessionID)
            return
          }

          context.ui.router.navigate({ type: "session", sessionID })
          if (context.ui.tabs.enabled()) {
            context.ui.tabs.focus(sessionID)
          }
        })
    })
  },
})
