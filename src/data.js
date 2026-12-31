export const name = 'Tynric_Carter'

export const projects = [
  {
    name: 'Tynk',
    group: 'Agent',
    tag: 'macOS · v2.6.0',
    brief: 'Zero-API multi-agent workspace for macOS',
    icon: '/images/tynk-icon.png',
    desc: 'Zero API keys. Unite your local CLI agents (Codex, Claude Code, Gemini, Antigravity) and Meta Muse cloud accounts in one native macOS workspace to plan, debate, review, and ship real code.',
    image: '/images/tynk.png',
    downloadUrl: 'https://github.com/Tynric/Tynk/releases/download/v2.6.0/Tynk-2.6.0-mac-arm64.dmg',
    downloadLabel: 'Download for macOS (Apple Silicon)',
    websiteUrl: 'https://github.com/Tynric/Tynk/releases/tag/v2.6.0',
    websiteLabel: 'Release v2.6.0',
    github: 'https://github.com/Tynric/Tynk',
    features: [
      {
        title: 'Shared Multi-Agent Rooms',
        desc: 'Run specialized CLI and cloud agents side by side in one project thread — @mention agents, delegate roles, and review real files together.',
        image: '/images/tynk.png'
      },
      {
        title: '1-Click Local CLI & MCP Setup',
        desc: 'Auto-detects Codex, Claude Code, Gemini CLI, Qwen, Kimi, Grok, Antigravity, and Cursor — injects MCP config and imports them into any project in one click.',
        image: '/images/tynk-cli-setup.png'
      },
      {
        title: 'Muse Cloud Direct & Multi-Account',
        desc: 'Connect Meta Muse accounts directly over encrypted channels with Peer Mesh sync, live quota visibility, approvals, and isolated multi-account Gemini CLI sessions.',
        image: '/images/tynk-muse-accounts.png'
      },
      {
        title: 'Native macOS App & Local Security',
        desc: 'Self-contained Apple Silicon .dmg with bundled Node 24 runtime, loopback-only hub (127.0.0.1), isolated Git worktrees, and sandboxed previews.',
        image: '/images/tynk-security.png'
      }
    ]
  },
  {
    name: '观己图鉴',
    group: 'Web',
    tag: '东方美学 · 自我探索测试',
    brief: '观山海，亦观己 — interactive atlas of self-discovery tests',
    icon: '/images/icons/guanji.svg',
    desc: 'A growing collection of Eastern-aesthetic personality and self-discovery tests — 山海异兽、梦境、江湖 and more, each result with its own gongbi-style illustration. First test free, one unlock for everything.',
    websiteUrl: 'https://test.tynriclab.cv/',
    websiteLabel: '开始测试',
    features: [
      {
        title: '36 套测试 · 384 幅图鉴',
        desc: 'From 山海经 beasts to dreams and jianghu personas — every result carries its own illustration and a full reading.'
      },
      {
        title: '强偏向评分',
        desc: 'Large question banks drawn 25 at a time with strong-bias scoring, so results actually differ from person to person.'
      }
    ]
  },
  {
    name: 'X-Copilot',
    group: 'X Tools',
    tag: 'Chrome Web Store · v1.2.2',
    brief: 'X slang decoder & inline reply copilot',
    icon: '/images/copilot.png',
    desc: 'Decode X slang and thread context in one click, and draft sharp, context-aware US English replies right inside the composer.',
    downloadUrl: 'https://chromewebstore.google.com/detail/x-copilot/mpokhmfdppiokdijmmighhcelakngahf',
    downloadLabel: 'Install Chrome Extension',
    github: 'https://github.com/Tynric/Xtranslation',
    features: [
      {
        title: '1-Click Slang & Context Decode',
        desc: 'Break down X-native slang, sarcasm, and thread nuance without leaving your timeline.'
      },
      {
        title: 'Inline Reply Polish (Alt + T)',
        desc: 'Turn rough thoughts into natural, tone-matched English replies directly inside the reply box.'
      },
      {
        title: 'Multi-Model & Zero Data Collection',
        desc: 'Bring your own DeepSeek, OpenAI, Gemini, Groq, or local Ollama key with zero tracking.'
      }
    ]
  },
  {
    name: 'ReelCraft Studio',
    group: 'Video',
    tag: 'Storyboard · Prompts',
    brief: 'Video storyboard & camera prompts',
    icon: '/images/icons/reelcraft.svg',
    desc: 'Deconstruct reference videos, structure storyboards, extract key frames, and export production-ready camera prompts.',
    features: [
      {
        title: 'Reference Video Breakdown',
        desc: 'Split reference clips into clean shot beats and extract key frames automatically.'
      },
      {
        title: 'Camera Movement Presets',
        desc: 'Generate structured front-POV, tracking, and handheld prompts ready for video models.'
      }
    ]
  },
  {
    name: 'X-Workflow',
    group: 'X Tools',
    tag: 'Creator Workspace',
    brief: 'Local X content creation suite',
    icon: '/images/icons/xworkflow.svg',
    desc: 'Take ideas from topic scouting and drafting to covers and annotated visuals in one local workflow.',
    websiteUrl: 'https://x-workflow.vercel.app',
    websiteLabel: 'Visit Website',
    github: 'https://github.com/Tynric/X-Workflow',
    features: [
      {
        title: 'Topic Scouting & Drafting',
        desc: 'Capture angles, structure threads, and refine hooks in a focused local workspace.'
      },
      {
        title: 'Covers & Annotated Visuals',
        desc: 'Produce clean post covers and annotated callout graphics alongside your copy.'
      }
    ]
  },
  {
    name: 'Video Creator Studio',
    group: 'Video',
    tag: 'Motion Scenes',
    brief: 'Programmatic motion scene studio',
    icon: '/images/icons/videocreator.svg',
    desc: 'Compose video scenes programmatically — exploring collage animation, physics demos, and chalkboard explainers.',
    features: [
      {
        title: 'Code-Driven Scene Composition',
        desc: 'Author repeatable motion timelines, transitions, and camera cues directly in code.'
      },
      {
        title: 'Visual Explainer Templates',
        desc: 'Switch between collage cuts, physics simulations, and chalkboard diagram styles.'
      }
    ]
  },
  {
    name: 'Codex Video',
    group: 'Video',
    tag: 'Creative Lab',
    brief: 'Codex-driven generative video lab',
    icon: '/images/icons/codexvideo.svg',
    desc: 'Experimental generative video workflows driven directly by Codex.',
    features: [
      {
        title: 'Prompt-to-Pipeline Generation',
        desc: 'Orchestrate multi-step generative video experiments directly from agentic scripts.'
      },
      {
        title: 'Rapid Style Iteration',
        desc: 'Compare motion seeds, pacing, and visual treatments across fast local runs.'
      }
    ]
  },
  {
    name: 'My Web',
    group: 'Web',
    tag: 'AI Store Demo',
    brief: 'Interactive AI storefront prototype',
    icon: '/images/icons/myweb.svg',
    desc: 'End-to-end interactive storefront prototype from browsing and plan selection to simulated checkout.',
    features: [
      {
        title: 'Product Discovery & Plan Picker',
        desc: 'Browse offerings and compare tiers with responsive state updates.'
      },
      {
        title: 'Simulated Checkout Flow',
        desc: 'Walk through cart review, order summary, and confirmation end to end.'
      }
    ]
  },
  {
    name: 'Distill',
    group: 'Agent',
    tag: 'Style Lab',
    brief: 'Writing voice & style distillation',
    icon: '/images/icons/distill.svg',
    desc: 'Distill distinctive voice, rhythm, and writing patterns straight from raw creative samples.',
    features: [
      {
        title: 'Voice Pattern Extraction',
        desc: 'Analyze cadence, vocabulary, and structural habits from raw writing samples.'
      },
      {
        title: 'Reusable Style Profiles',
        desc: 'Export compact style instructions that keep generated drafts sounding unmistakably yours.'
      }
    ]
  }
]

export const photos = []
export const contact = {email:'tynriccarter@gmail.com', qq:'782913026@qq.com', outlook:'tynric@outlook.com', github:'Tynric'}
