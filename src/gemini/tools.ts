export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: string;
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export const ZOYA_TOOLS: ToolDefinition[] = [
  {
    name: 'getCurrentTime',
    description: 'Get the current system date, time, and timezone information.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'getWeather',
    description: 'Get current weather conditions and temperature for a given city or location.',
    parameters: {
      type: 'OBJECT',
      properties: {
        location: {
          type: 'STRING',
          description: 'City and state/country, e.g. "Tokyo, Japan", "Seattle, WA", "London".',
        },
      },
      required: ['location'],
    },
  },
  {
    name: 'openWebsite',
    description: 'Request opening a specific URL or web application in a browser tab (e.g. GitHub, YouTube, news, documentation).',
    parameters: {
      type: 'OBJECT',
      properties: {
        url: {
          type: 'STRING',
          description: 'The complete web URL to open, starting with https://',
        },
        description: {
          type: 'STRING',
          description: 'A brief note explaining what is being opened (e.g. "GitHub Dashboard")',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'searchWeb',
    description: 'Perform a web search for real-time news, articles, facts, or technical documentation.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description: 'The search query to look up on the web.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'createReminder',
    description: 'Create an active reminder for the user with a title and target time.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: {
          type: 'STRING',
          description: 'What the reminder is about (e.g., "Submit homework", "Drink water", "Call Alex").',
        },
        time: {
          type: 'STRING',
          description: 'When the reminder should trigger (e.g., "in 10 minutes", "tomorrow at 9am", "5:00 PM").',
        },
      },
      required: ['title', 'time'],
    },
  },
  {
    name: 'createTask',
    description: 'Add a new action item or task to the user study/work task list.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: {
          type: 'STRING',
          description: 'The task title or action description.',
        },
        priority: {
          type: 'STRING',
          description: 'Priority level: "low", "medium", or "high". Defaults to medium.',
        },
        due: {
          type: 'STRING',
          description: 'Optional due date or timeline.',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'controlMusic',
    description: 'Control background audio or music player (play, pause, next track, or change track).',
    parameters: {
      type: 'OBJECT',
      properties: {
        action: {
          type: 'STRING',
          description: 'One of: "play", "pause", "skip", "volume", "ambient_cyberpunk", "ambient_lofi", "ambient_zen".',
        },
        song: {
          type: 'STRING',
          description: 'Optional genre, track name, or mood.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'saveMemory',
    description: 'Save a notable user preference, episodic memory, or project detail to Zoya long-term memory store.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: {
          type: 'STRING',
          description: 'One of "preference", "episodic", "identity".',
        },
        key: {
          type: 'STRING',
          description: 'Short descriptor key, e.g. "favorite_framework", "current_project", "learning_goal".',
        },
        value: {
          type: 'STRING',
          description: 'The memory content to remember across sessions.',
        },
      },
      required: ['category', 'key', 'value'],
    },
  },
  {
    name: 'setEmotion',
    description: 'Update Zoya visual emotional facial expression to reflect conversational nuance.',
    parameters: {
      type: 'OBJECT',
      properties: {
        emotion: {
          type: 'STRING',
          description: 'One of: "neutral", "happy", "excited", "confused", "frustrated", "curious", "serious", "concerned", "playful"',
        },
      },
      required: ['emotion'],
    },
  },
];
