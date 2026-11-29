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
  {
    name: 'openApp',
    description:
      'Open an application or web app (such as WhatsApp, Instagram, Phone, Messages, Gmail, YouTube, Spotify, Google Maps, Telegram, Snapchat, X, Discord, Calendar, Settings, etc.) optionally with a search query or target.',
    parameters: {
      type: 'OBJECT',
      properties: {
        appName: {
          type: 'STRING',
          description: 'Name of the app to open, e.g. "WhatsApp", "Instagram", "YouTube", "Spotify", "Maps", "Telegram".',
        },
        target: {
          type: 'STRING',
          description: 'Optional search query, handle, or phone number inside the app.',
        },
      },
      required: ['appName'],
    },
  },
  {
    name: 'makeCall',
    description: 'Initiate a phone call to a contact name or phone number via the device dialer (tel: link).',
    parameters: {
      type: 'OBJECT',
      properties: {
        recipient: {
          type: 'STRING',
          description: 'Contact name or phone number to call.',
        },
        phoneNumber: {
          type: 'STRING',
          description: 'Explicit phone number (including country code if available) if known.',
        },
      },
      required: ['recipient'],
    },
  },
  {
    name: 'sendSms',
    description: 'Compose and launch an SMS text message to a contact or phone number.',
    parameters: {
      type: 'OBJECT',
      properties: {
        recipient: {
          type: 'STRING',
          description: 'Contact name or phone number.',
        },
        phoneNumber: {
          type: 'STRING',
          description: 'Explicit phone number if known.',
        },
        message: {
          type: 'STRING',
          description: 'The SMS message body text.',
        },
      },
      required: ['recipient', 'message'],
    },
  },
  {
    name: 'sendWhatsApp',
    description: 'Open WhatsApp with a pre-filled message to a contact or phone number.',
    parameters: {
      type: 'OBJECT',
      properties: {
        recipient: {
          type: 'STRING',
          description: 'Contact name or phone number.',
        },
        phoneNumber: {
          type: 'STRING',
          description: 'Phone number with country code if known (e.g. "+14155551234").',
        },
        message: {
          type: 'STRING',
          description: 'The WhatsApp message text.',
        },
      },
      required: ['recipient', 'message'],
    },
  },
  {
    name: 'openInstagram',
    description: 'Open Instagram home, reels, DM inbox, or a specific Instagram profile and optionally copy a drafted DM.',
    parameters: {
      type: 'OBJECT',
      properties: {
        action: {
          type: 'STRING',
          description: 'One of: "open_app", "open_profile", "open_dm", "open_reels", "search".',
        },
        username: {
          type: 'STRING',
          description: 'Instagram username/handle (without @) or contact name.',
        },
        message: {
          type: 'STRING',
          description: 'Optional DM text to copy to clipboard so the user can paste it immediately.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'sendEmail',
    description: 'Open the default email client with a pre-filled recipient, subject, and body.',
    parameters: {
      type: 'OBJECT',
      properties: {
        to: {
          type: 'STRING',
          description: 'Recipient email address or saved contact name.',
        },
        subject: {
          type: 'STRING',
          description: 'Email subject line.',
        },
        body: {
          type: 'STRING',
          description: 'Email body text.',
        },
      },
      required: ['to', 'subject', 'body'],
    },
  },
  {
    name: 'manageContact',
    description: 'Save, look up, or list user contacts (name, phone number, Instagram handle, email) for quick calling and messaging.',
    parameters: {
      type: 'OBJECT',
      properties: {
        action: {
          type: 'STRING',
          description: 'One of: "save", "lookup", "list".',
        },
        name: {
          type: 'STRING',
          description: 'Contact name.',
        },
        phone: {
          type: 'STRING',
          description: 'Phone number with country code.',
        },
        instagram: {
          type: 'STRING',
          description: 'Instagram handle (without @).',
        },
        email: {
          type: 'STRING',
          description: 'Email address.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'singSong',
    description:
      'Play live musical chord & melody accompaniment while Zoya sings, and project the song title and lyrics on the Jarvis HUD.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: {
          type: 'STRING',
          description: 'Title of the song or melody being performed.',
        },
        style: {
          type: 'STRING',
          description: 'Musical style preset: "pop", "lullaby", "lofi", "upbeat", "acoustic", or "birthday".',
        },
        tempo: {
          type: 'NUMBER',
          description: 'Tempo in BPM (between 60 and 140).',
        },
        lyrics: {
          type: 'STRING',
          description: 'The short lyrics or sung lines to display live on screen.',
        },
        melody: {
          type: 'STRING',
          description: 'Optional comma-separated note sequence like "C4,E4,G4,A4,G4,E4,C4".',
        },
      },
      required: ['title', 'style', 'lyrics'],
    },
  },
  {
    name: 'showStudyCard',
    description:
      'Project a structured Jarvis teaching card on screen with step-by-step explanations, formulas/code examples, and a quick check question while tutoring the user.',
    parameters: {
      type: 'OBJECT',
      properties: {
        topic: {
          type: 'STRING',
          description: 'Topic or lesson title being taught.',
        },
        level: {
          type: 'STRING',
          description: 'Learner level: "beginner", "intermediate", or "advanced".',
        },
        keyConcept: {
          type: 'STRING',
          description: 'Crisp 1-2 sentence core intuition or analogy.',
        },
        steps: {
          type: 'ARRAY',
          items: { type: 'STRING' },
          description: '2 to 4 clear step-by-step takeaways.',
        },
        example: {
          type: 'STRING',
          description: 'Optional formula, code snippet, or worked example.',
        },
        checkQuestion: {
          type: 'STRING',
          description: 'Optional quick active-recall question to verify understanding.',
        },
      },
      required: ['topic', 'keyConcept', 'steps'],
    },
  },
  {
    name: 'setPersonaMode',
    description:
      'Switch Zoya active persona mode to match what the user wants: "adaptive" (all-in-one natural companion), "singer" (live vocalist), "teacher" (master human tutor), or "jarvis" (crisp autonomous commander).',
    parameters: {
      type: 'OBJECT',
      properties: {
        mode: {
          type: 'STRING',
          description: 'One of: "adaptive", "singer", "teacher", "jarvis".',
        },
      },
      required: ['mode'],
    },
  },
];
