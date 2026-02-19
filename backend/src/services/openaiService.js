const OpenAI = require('openai');
const logger = require('../utils/logger');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const POST_LENGTH_MAP = {
  short: 120,
  medium: 220,
  long: 380,
};

const POST_TYPE_BLUEPRINTS = {
  milestone: {
    instruction: 'Celebrate a concrete project milestone with specific measurable details.',
    hooks: [
      'We just hit [X] — here is what it took.',
      '[Number] weeks ago this was just an idea. Today it is live.',
      'Most people never see the work behind a launch. Here is ours.',
    ],
    structure: '1-sentence milestone statement → 2–3 specific challenges overcome → concrete result or metric → what is coming next',
  },
  tutorial: {
    instruction: 'Teach one focused concept or technique from the project with actionable steps.',
    hooks: [
      'Here is the exact process we used to solve [specific problem].',
      'I wasted 3 days figuring this out so you do not have to.',
      'Most developers skip this step. We did not.',
    ],
    structure: 'The problem statement → numbered step-by-step breakdown (3–5 steps) → the key insight → invite questions',
  },
  reflection: {
    instruction: 'Share honest, specific lessons from failure, pivots, or unexpected challenges.',
    hooks: [
      'We made a mistake that cost us [X]. Here is what we learned.',
      'I thought I knew how to do this. I was wrong.',
      'The hardest part of building this was not the code.',
    ],
    structure: 'What we expected → what actually happened → the real lesson → broader principle others can apply',
  },
  summary: {
    instruction: 'Deliver a punchy, structured progress update with real numbers or outcomes.',
    hooks: [
      'Project update: [X] done, [Y] in progress, [Z] learned.',
      '[Month] in review — here is where we stand.',
      'Quick update on the build. More progress than expected.',
    ],
    structure: 'Current status snapshot → 2–3 key wins (with specifics) → 1 honest challenge → next milestone',
  },
  announcement: {
    instruction: 'Announce a feature, launch, or update with energy and clear value to the audience.',
    hooks: [
      'We just shipped something we have been building for [X] weeks.',
      'Big update — [feature] is now live.',
      'We built this because users kept asking for it.',
    ],
    structure: 'The announcement → the problem it solves → how it works (simply) → call to action or invite feedback',
  },
  tip: {
    instruction: 'Share 3–5 highly specific, actionable tips that add immediate professional value.',
    hooks: [
      '[Number] things I wish I knew before building [project type].',
      'After [X] weeks of building, here are the tools that actually saved us time.',
      'Stop making these mistakes in [topic area].',
    ],
    structure: 'Opening hook → numbered tips with a one-line explanation each → closing takeaway or question',
  },
};

const TONE_GUIDELINES = {
  professional: 'Clear, confident, and polished. Authoritative without being stiff. Sentences are direct. No filler phrases.',
  inspirational: 'Warm, human, and forward-looking. Uses personal story beats. Celebrates effort and growth, not just outcomes.',
  educational: 'Clean and structured like a textbook-meets-blog. Explains clearly, defines terms when needed, prioritises clarity over cleverness.',
  casual: 'Conversational and peer-to-peer. Short punchy sentences. Reads like a smart friend texting you a hot take.',
  corporate: 'Strategic and outcome-focused. Emphasises business value, ROI, and team impact. Professional vocabulary.',
  technical: 'Precise and specific. Uses correct technical terminology without over-explaining to experts. Values depth over breadth.',
};

const AUDIENCE_GUIDELINES = {
  novice: 'Write as if explaining to a smart non-technical person. Avoid acronyms or define them immediately. Analogies are welcome.',
  intermediate: 'Assume the reader knows the basics. Use industry terms naturally. Give enough context to be credible, not exhaustive.',
  expert: 'Write peer-to-peer. Skip the basics. Go deep on nuance, trade-offs, and non-obvious insights.',
};

/**
 * Build the prompt for post generation
 */
const buildPrompt = ({ project, sequenceNumber, postType, totalCount, index }) => {
  const targetWords = POST_LENGTH_MAP[project.postLength] || POST_LENGTH_MAP.medium;
  const blueprint = POST_TYPE_BLUEPRINTS[postType] || POST_TYPE_BLUEPRINTS.milestone;
  const toneGuide = TONE_GUIDELINES[project.tone] || TONE_GUIDELINES.professional;
  const audienceGuide = AUDIENCE_GUIDELINES[project.audienceLevel] || AUDIENCE_GUIDELINES.intermediate;

  const milestonesText = project.milestones && project.milestones.length > 0
    ? `\n\nProject Milestones:\n${project.milestones.map((m, i) => `  ${i + 1}. ${m.title}${m.completed ? ' ✓ Completed' : ' (in progress)'}: ${m.description || ''}`).join('\n')}`
    : '';

  const hookExamples = blueprint.hooks.map((h, i) => `  ${i + 1}. "${h}"`).join('\n');

  const systemPrompt = `You are a world-class LinkedIn ghostwriter who has grown professional accounts to 50,000+ followers across the tech and software industry. You deeply understand what makes LinkedIn content perform:

• LinkedIn rewards posts that feel HUMAN and SPECIFIC, not generic or corporate.
• The first 2 lines are critical — they must make the reader click "see more".
• Short paragraphs (1–3 sentences) and white space increase readability on mobile.
• Bullet points work best when each point is a standalone idea, not a continuation.
• The strongest posts share ONE clear idea and make it memorable.
• Never use buzzwords: "game-changer", "synergy", "leverage", "excited to announce", "thrilled", "passion".
• Write in first person. Authentic and direct.

Your goal is to produce a post that feels like it was written by a real, thoughtful professional — not by AI.`;

  const userPrompt = `Write LinkedIn post #${sequenceNumber} of ${totalCount} for this project.

---
PROJECT CONTEXT
Name: ${project.name}
Description: ${project.description}${milestonesText}
---

POST SPECIFICATIONS
Type: ${blueprint.instruction}
Tone: ${toneGuide}
Audience: ${audienceGuide}
Target length: ~${targetWords} words
Post in series: #${sequenceNumber} of ${totalCount} — ${index === 0 ? 'This is the FIRST post. Set the scene and introduce the project naturally within the content.' : `This is a FOLLOW-UP post. Do NOT re-introduce the project from scratch. Build on the journey.`}

REQUIRED STRUCTURE
${blueprint.structure}

HOOK — choose ONE of these styles or write a stronger variant:
${hookExamples}
The hook must be on its own line. It must be specific to THIS project, not generic.

FORMATTING RULES (critical for LinkedIn)
• Use blank lines between every paragraph — LinkedIn collapses walls of text.
• If using bullets, each bullet is ONE idea on ONE line. Max 5 bullets.
• Hashtags go on the LAST line, separated from the body by a blank line. Use 4–5 hashtags. Choose specific ones, not just #Tech.
• Emojis: 0–2 maximum. Only if they fit the tone naturally.
• NO bold/italic markdown (LinkedIn does not render it).
• Do NOT write a headline or title before the post.

QUALITY CHECK — before returning, verify:
✓ First line is a specific, compelling hook (not "I am excited to share...")
✓ There is at least one concrete detail (number, name, outcome, decision)
✓ The post teaches, inspires, or informs — it has real value for the reader
✓ It ends with a question or CTA that invites genuine comments
✓ It reads like a person wrote it, not a template

Return ONLY the post text. No labels, no explanations, no meta-commentary.`;

  return { systemPrompt, userPrompt };
};

/**
 * Call OpenAI to generate post content
 */
const generatePost = async ({ systemPrompt, userPrompt, project, postType, sequenceNumber }) => {
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'sk-your-openai-api-key-here') {
    logger.warn('OpenAI API key not configured. Returning mock post.');
    return generateMockPost({ project, postType, sequenceNumber });
  }

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 1200,
      temperature: 0.72,
    });

    const text = response.choices[0]?.message?.content?.trim();
    if (!text) throw new Error('Empty response from OpenAI');
    return text;
  } catch (error) {
    logger.error(`OpenAI API error: ${error.message}`);

    if (error.status === 429 || (error.message && error.message.includes('429'))) {
      logger.warn('OpenAI quota exceeded (429). Falling back to mock post.');
      return generateMockPost({ project, postType, sequenceNumber });
    }

    throw error;
  }
};

/**
 * Translate an English LinkedIn post to Sinhala
 * Returns null if translation is unavailable or fails
 */
const translateToSinhala = async (englishText) => {
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'sk-your-openai-api-key-here') {
    return null;
  }
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are a professional translator specialising in Sinhala (සිංහල). Translate the given LinkedIn post from English to natural, fluent Sinhala that reads well on a professional network.

Rules:
- Preserve the original paragraph structure and blank lines exactly.
- Keep hashtags in their original English form at the end.
- Keep any numbers, brand names, and technical terms (e.g. API, MERN, MongoDB) in English — do not transliterate them.
- The tone and formality must match the original post.
- Return ONLY the translated Sinhala text. No explanation, no labels.`,
        },
        {
          role: 'user',
          content: `Translate this LinkedIn post to Sinhala:\n\n${englishText}`,
        },
      ],
      max_tokens: 1400,
      temperature: 0.2,
    });
    return response.choices[0]?.message?.content?.trim() || null;
  } catch (error) {
    logger.warn(`Sinhala translation failed: ${error.message}`);
    return null;
  }
};

const generateMockPost = ({ project, postType, sequenceNumber } = {}) => {
  const name = (project && project.name) ? project.name : 'this project';
  const desc = (project && project.description) ? project.description : 'an innovative software project';
  const tone = (project && project.tone) ? project.tone : 'professional';
  const seq  = sequenceNumber || 1;
  const type = postType || 'milestone';

  const milestoneList = (project && project.milestones && project.milestones.length > 0)
    ? project.milestones.slice(0, 3).map((m) => `• ${m.title}${m.completed ? ' (completed)' : ''}`).join('\n')
    : '• Core architecture finalised\n• First working prototype shipped\n• Initial user feedback collected';

  const hashtags = {
    milestone:    '#BuildInPublic #SoftwareDevelopment #TechMilestone #ProjectManagement #Engineering',
    tutorial:     '#SoftwareDevelopment #TechTutorial #LearnToCode #EngineeringBestPractices #DevTips',
    reflection:   '#LessonsLearned #SoftwareEngineering #TechCareer #BuildInPublic #GrowthMindset',
    summary:      '#ProjectUpdate #SoftwareDevelopment #TechLeadership #BuildInPublic #Engineering',
    announcement: '#ProductLaunch #SoftwareDevelopment #TechInnovation #BuildInPublic #NewFeature',
    tip:          '#DevTips #SoftwareEngineering #TechCareer #CodingBestPractices #ProductivityHacks',
  };

  const tags = hashtags[type] || hashtags.milestone;

  const templates = {
    milestone: `Post #${seq} — ${name}

We just crossed a milestone that genuinely felt impossible three months ago.

${name} is ${desc}

Here is an honest look at where we stand today:

${milestoneList}

What actually got us here was not a single breakthrough moment. It was dozens of small, deliberate decisions made under pressure.

The decision to rebuild the data layer from scratch in week four — painful at the time, right call in hindsight.

The decision to cut scope ruthlessly before the first internal review — frustrating for everyone, but it kept us focused.

The decision to write documentation before the code was stable — unusual, but it forced clarity on what we were actually building.

Engineering is easy to romanticise from the outside. The reality is a long sequence of trade-offs with incomplete information.

If you are in the middle of something hard right now: the confusion you are feeling is not a sign you are doing it wrong. It is a sign you are doing it for real.

What trade-off are you navigating in your current project?

${tags}`,

    tutorial: `Post #${seq} — ${name}

Here is exactly how we solved one of the hardest technical problems in ${name}.

${desc}

This is not theory. This is the specific process we used, and it saved us at least two weeks of rework.

Step 1 — Define the problem in one sentence before writing a single line of code.
We spent 90 minutes whiteboarding until we could describe the problem in under 15 words. That clarity changed everything downstream.

Step 2 — Isolate the smallest possible version of the problem.
Instead of solving for production scale, we built a proof of concept with fake data. It exposed three assumptions we had wrong.

Step 3 — Make it work, then make it right, then make it fast.
In that order. Always. Optimising before it works is one of the most common ways to waste a week.

Step 4 — Write the test before you ship.
Not TDD in the strict sense — just: what would convince you this is actually working? Write that check first.

Step 5 — Document the decision, not just the code.
Future you — or your teammate — does not need to know what the code does. They need to know why you made the choices you made.

This process is not glamorous. But it is repeatable, and repeatable beats brilliant every time.

Which of these steps do you consistently skip under deadline pressure?

${tags}`,

    reflection: `Post #${seq} — ${name}

I am going to be honest about something most project updates leave out.

${name} — ${desc} — has not gone to plan. Not even close.

And I think that is worth talking about.

Three things we got genuinely wrong:

1. We underestimated the integration complexity by a factor of two.
We scoped two weeks. It took four. The interfaces between systems were far more fragile than our design docs suggested.

2. We shipped before the observability was ready.
We were eager to get something live. What we got instead was a black box that failed silently and took us three days to diagnose.

3. We did not align on definitions early enough.
The word "done" meant different things to different team members. That mismatch cost us a full sprint of rework.

Here is what we learned:

The gap between a working prototype and a production-ready system is almost always larger than estimated. Budget for it explicitly.

Instrumentation and logging are not optional extras you add later. They are part of the feature.

Definitions matter more than processes. Before you agree on how to work together, agree on what words mean.

None of these are original insights. But living through them makes them stick in a way that reading about them never does.

What is one mistake from a past project that fundamentally changed how you work now?

${tags}`,

    summary: `Post #${seq} — Project update: ${name}

Quick, honest status update. No spin.

What the project is:
${desc}

What we have shipped:
${milestoneList}

Numbers that matter right now:
• Development velocity is stable — we are hitting weekly goals 4 out of 5 weeks
• Technical debt backlog has 11 items; we are closing 2 per sprint
• Test coverage is at 74% and climbing
• Zero critical bugs in production for the past 3 weeks

What is blocking us:
• Third-party API documentation is incomplete — we are working around it
• One key architectural decision is still open; we expect to close it this week

What is coming next:
• Performance optimisation pass on the most-used endpoints
• First external demo with a select group of early users
• Hardening the deployment pipeline for reliability

The honest summary: we are behind the original timeline by about 12%, ahead on quality, and the team is in good shape.

Building in public means sharing the real numbers, not just the highlight reel.

Happy to answer specific questions in the comments.

${tags}`,

    announcement: `Post #${seq} — ${name}

We just shipped something we have been building for months, and I want to tell you why it actually matters.

${name}: ${desc}

This did not start as a product decision. It started as a frustration.

We kept running into the same wall: the tools that existed either did too much and were overwhelming, or did too little and left the hardest problems unsolved. We wanted something in between — focused, fast, and built for the specific workflow we actually use.

So we built it.

Key capabilities now live:
${milestoneList}

What makes this different from the existing alternatives:
• It is designed around workflow, not features
• The defaults are right for 80% of cases without any configuration
• It gets out of the way when you do not need it

This is a first release. It is solid, it is tested, and it solves the core problem. It is not perfect. We know exactly what we want to improve and we have a clear roadmap.

If this sounds like something relevant to your work, I would genuinely value your feedback — even if it is critical. Especially if it is critical.

What feature would make this immediately useful for you?

${tags}`,

    tip: `Post #${seq} — Hard-won lessons from building ${name}

${desc}

After [months] in the build, here are five things I wish I had known before we started.

1. The schema is your most important early decision.
Everything downstream — performance, flexibility, query complexity — flows from how you model your data. Get this wrong and you will pay for it every week for the rest of the project. Spend more time here than feels comfortable.

2. Readable code beats clever code every time.
The cleverest solution you write today will confuse you in three months. Write for the person maintaining this at 11pm before a release. That person may be you.

3. Environment parity is not optional.
If your development environment does not behave like production, you are not testing what you think you are testing. The time spent getting this right is always recovered in debugging time saved.

4. Automate the things that slow you down the most first.
Do not automate everything at once. Find the one manual step that is killing your momentum and eliminate that. Then the next one.

5. Ship something real to a real user as early as possible.
Internal demos lie. User behaviour tells the truth. The faster you get real usage data, the faster you stop building the wrong thing.

None of these are new ideas. The hard part is applying them under pressure when shortcuts feel necessary.

Which of these do you find hardest to stick to?

${tags}`,
  };

  return templates[type] || templates.milestone;
};

module.exports = { buildPrompt, generatePost, translateToSinhala };
