import { Plugin } from "@opencode/plugin"

const BROAD_BRANCHES = new Set(["master", "sdlgpu"])

function trimPath(value: string) {
  return value.replace(/[\\/]+$/, "")
}

function baseName(value: string) {
  const trimmed = trimPath(value)
  return trimmed.split(/[\\/]/).pop() ?? trimmed
}

function isSameOrInside(child: string, parent: string) {
  const c = trimPath(child)
  const p = trimPath(parent)
  return c === p || c.startsWith(`${p}/`)
}

function cleanTitle(title: string | undefined, path: string) {
  const raw = title?.trim() || baseName(path).replace(/\.md$/i, "").replace(/[-_]+/g, " ")
  const cleaned = raw.replace(/^handoff\s*:\s*/i, "").trim()
  return (cleaned || "Continue implementation").slice(0, 80)
}

function slugify(value: string) {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "")
  return slug || "handoff"
}

function findExistingWorktree(
  worktrees: ReadonlyArray<{ directory: string }>,
  wanted: string,
) {
  const target = trimPath(wanted)
  const targetName = baseName(wanted)
  return worktrees.find(
    (item) => trimPath(item.directory) === target || baseName(item.directory) === targetName,
  )
}

function implementerPrompt(path: string, worktree?: string) {
  const worktreeNote = worktree
    ? `\n\nYou are working in the isolated worktree ${worktree}. Treat that checkout as this repository; relative paths in the brief refer there. Do not edit the original checkout.`
    : ""

  return `Read the implementation handoff at ${path}.${worktreeNote}

You are the implementer. Before editing, verify the brief's claims against the current repository and report any discrepancies or stale assumptions. Then implement the problems in the brief in the stated order. Work in small batches, run the stated tests after each batch, and do not expand scope beyond the brief. If the brief conflicts with the code or tests, stop and tell me rather than guessing.

At the end, report what changed, the test commands and their output, anything not done, and any deviations from the brief.`
}

export default Plugin.define({
  id: "handoff.server",
  async setup(ctx) {
    await ctx.tool.transform((editor) => {
      editor.add({
        name: "start_implementer_session",
        description:
          "Create a fresh build session for a written handoff document, optionally in a worktree, send the implementer prompt, and focus it in the TUI.",
        input: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Absolute path to the handoff document.",
            },
            title: {
              type: "string",
              description:
                "Short descriptive task title, without the 'Handoff:' prefix. Used for the session title and generated worktree name.",
            },
            worktree: {
              type: "string",
              description:
                "Optional existing worktree name or path to use, or a name for a new worktree. Omit to choose automatically.",
            },
          },
          required: ["path"],
          additionalProperties: false,
        },
        execute: async ({ path, title, worktree }, context) => {
          const parent = await ctx.session.get({ sessionID: context.sessionID })
          const projectID = parent.projectID
          const location = ctx.location
          const currentDir = parent.location?.directory ?? location.directory

          const worktrees = await ctx.worktree
            .list({ projectID })
            .catch(() => [] as Array<{ directory: string; strategy?: string }>)

          const currentWorktree = worktrees.find(
            (item) =>
              isSameOrInside(currentDir, item.directory) ||
              trimPath(item.directory) === trimPath(location.project.directory),
          )
          const inWorktree =
            Boolean(currentWorktree) ||
            trimPath(location.project.directory) !== trimPath(location.project.canonical)

          let branch: string | undefined
          try {
            const vcs = await ctx.vcs.get()
            branch = vcs?.branch.current?.trim()
          } catch {
            branch = undefined
          }

          let priorHandoffs = 0
          try {
            const page = await ctx.session.list({
              project: projectID,
              archived: false,
              search: "Handoff:",
              limit: 100,
            })
            priorHandoffs = page.data.filter(
              (session) =>
                session.id !== parent.id &&
                session.projectID === projectID &&
                session.metadata?.handoff === "implementer",
            ).length
          } catch {
            priorHandoffs = 0
          }

          const wanted = worktree?.trim()
          const namedWorktree = wanted ? findExistingWorktree(worktrees, wanted) : undefined
          const branchNeedsWorktree = !inWorktree && Boolean(branch && BROAD_BRANCHES.has(branch))
          const shouldCreateWorktree =
            !namedWorktree && (Boolean(wanted) || priorHandoffs > 0 || branchNeedsWorktree)

          const displayTitle = cleanTitle(title, path)
          const sessionTitle = `Handoff: ${displayTitle}`
          let sessionDir = currentDir
          let usedWorktree = currentWorktree?.directory ?? (inWorktree ? currentDir : undefined)

          if (namedWorktree) {
            sessionDir = namedWorktree.directory
            usedWorktree = namedWorktree.directory
          } else if (shouldCreateWorktree) {
            const source = currentWorktree?.directory ?? location.project.canonical
            const worktreeName = slugify(wanted || displayTitle)
            const created = await ctx.worktree.create({
              projectID,
              name: worktreeName,
              from: source,
            })
            sessionDir = created.directory
            usedWorktree = created.directory
          }

          const created = await ctx.session.create({
            title: sessionTitle,
            agent: "build",
            ...(parent.model ? { model: parent.model } : {}),
            location: { directory: sessionDir },
            metadata: {
              handoff: "implementer",
              handoffParent: parent.id,
              ...(usedWorktree ? { worktree: usedWorktree } : {}),
            },
          })

          await ctx.session.prompt({
            sessionID: created.id,
            text: implementerPrompt(path, usedWorktree),
          })

          return {
            content: `Started "${sessionTitle}" (${created.id})${usedWorktree ? ` in worktree ${usedWorktree}` : ""}`,
          }
        },
      })
    })
  },
})
