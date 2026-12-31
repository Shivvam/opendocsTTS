export type HomeCommandAction =
  | 'create_doc'
  | 'open_doc'
  | 'start_dictation'
  | 'stop_listening';

export interface HomeVoiceCommandItem {
  action: HomeCommandAction;
  /** Primary phrase shown on the home page. */
  phrase: string;
  /** Normalized accepted aliases (including the primary phrase). */
  aliases: readonly string[];
}

interface HomeCommandLocale {
  heading: string;
  commands: readonly HomeVoiceCommandItem[];
}

const HOME_COMMAND_LOCALES: Record<string, HomeCommandLocale> = {
  en: {
    heading: 'Voice commands you can say',
    commands: [
      {
        action: 'create_doc',
        phrase: 'Create a document',
        aliases: [
          'create a document',
          'create document',
          'create the document',
          'create a new document',
          'create new document',
          'new document',
          'create a new doc',
          'new doc',
          'make a document',
          'make a new document',
        ],
      },
      {
        action: 'open_doc',
        phrase: 'Open a document',
        aliases: [
          'open a document',
          'open document',
          'open the document',
          'open a doc',
          'open doc',
          'open a file',
          'open file',
          'open existing document',
        ],
      },
      {
        action: 'start_dictation',
        phrase: 'Start dictation',
        aliases: [
          'start dictation',
          'start dictating',
          'start listening',
          'begin dictation',
          'dictate',
        ],
      },
      {
        action: 'stop_listening',
        phrase: 'Stop listening',
        aliases: [
          'stop listening',
          'stop dictation',
          'stop dictating',
          'stop mic',
          'stop',
        ],
      },
    ],
  },
  hi: {
    heading: 'वॉइस कमांड (बोलकर चुनें)',
    commands: [
      {
        action: 'create_doc',
        phrase: 'नया दस्तावेज़ बनाओ',
        aliases: ['नया दस्तावेज़ बनाओ', 'नया दस्तावेज बनाओ', 'नया डॉक्यूमेंट बनाओ', 'दस्तावेज़ बनाओ'],
      },
      {
        action: 'open_doc',
        phrase: 'दस्तावेज़ खोलो',
        aliases: ['दस्तावेज़ खोलो', 'दस्तावेज खोलो', 'डॉक्यूमेंट खोलो', 'फ़ाइल खोलो', 'फाइल खोलो'],
      },
      {
        action: 'start_dictation',
        phrase: 'डिक्टेशन शुरू करो',
        aliases: ['डिक्टेशन शुरू करो', 'बोलना शुरू करो', 'लिखना शुरू करो'],
      },
      {
        action: 'stop_listening',
        phrase: 'सुनना बंद करो',
        aliases: ['सुनना बंद करो', 'डिक्टेशन बंद करो', 'बंद करो'],
      },
    ],
  },
  mr: {
    heading: 'व्हॉइस कमांड्स (बोलून निवडा)',
    commands: [
      {
        action: 'create_doc',
        phrase: 'नवीन दस्तऐवज तयार करा',
        aliases: ['नवीन दस्तऐवज तयार करा', 'नवीन डॉक्युमेंट तयार करा', 'दस्तऐवज तयार करा'],
      },
      {
        action: 'open_doc',
        phrase: 'दस्तऐवज उघडा',
        aliases: ['दस्तऐवज उघडा', 'डॉक्युमेंट उघडा', 'फाइल उघडा'],
      },
      {
        action: 'start_dictation',
        phrase: 'डिक्टेशन सुरू करा',
        aliases: ['डिक्टेशन सुरू करा', 'बोलणे सुरू करा'],
      },
      {
        action: 'stop_listening',
        phrase: 'ऐकणे थांबवा',
        aliases: ['ऐकणे थांबवा', 'डिक्टेशन थांबवा', 'थांबवा'],
      },
    ],
  },
  ur: {
    heading: 'وائس کمانڈز',
    commands: [
      {
        action: 'create_doc',
        phrase: 'نئی دستاویز بنائیں',
        aliases: ['نئی دستاویز بنائیں', 'نیا ڈاکومنٹ بنائیں'],
      },
      {
        action: 'open_doc',
        phrase: 'دستاویز کھولیں',
        aliases: ['دستاویز کھولیں', 'فائل کھولیں'],
      },
      {
        action: 'start_dictation',
        phrase: 'ڈکٹیشن شروع کریں',
        aliases: ['ڈکٹیشن شروع کریں', 'بولنا شروع کریں'],
      },
      {
        action: 'stop_listening',
        phrase: 'سننا بند کریں',
        aliases: ['سننا بند کریں', 'ڈکٹیشن بند کریں'],
      },
    ],
  },
  es: {
    heading: 'Comandos de voz disponibles',
    commands: [
      {
        action: 'create_doc',
        phrase: 'Crear un documento',
        aliases: ['crear un documento', 'crear documento', 'nuevo documento'],
      },
      {
        action: 'open_doc',
        phrase: 'Abrir un documento',
        aliases: ['abrir un documento', 'abrir documento', 'abrir archivo'],
      },
      {
        action: 'start_dictation',
        phrase: 'Iniciar dictado',
        aliases: ['iniciar dictado', 'empezar a dictar', 'dictar'],
      },
      {
        action: 'stop_listening',
        phrase: 'Dejar de escuchar',
        aliases: ['dejar de escuchar', 'detener dictado', 'parar'],
      },
    ],
  },
  it: {
    heading: 'Comandi vocali disponibili',
    commands: [
      {
        action: 'create_doc',
        phrase: 'Crea un documento',
        aliases: ['crea un documento', 'crea documento', 'nuovo documento'],
      },
      {
        action: 'open_doc',
        phrase: 'Apri un documento',
        aliases: ['apri un documento', 'apri documento', 'apri file'],
      },
      {
        action: 'start_dictation',
        phrase: 'Avvia dettatura',
        aliases: ['avvia dettatura', 'inizia a dettare'],
      },
      {
        action: 'stop_listening',
        phrase: 'Smetti di ascoltare',
        aliases: ['smetti di ascoltare', 'ferma dettatura'],
      },
    ],
  },
  pt: {
    heading: 'Comandos de voz disponíveis',
    commands: [
      {
        action: 'create_doc',
        phrase: 'Criar um documento',
        aliases: ['criar um documento', 'criar documento', 'novo documento'],
      },
      {
        action: 'open_doc',
        phrase: 'Abrir um documento',
        aliases: ['abrir um documento', 'abrir documento', 'abrir arquivo'],
      },
      {
        action: 'start_dictation',
        phrase: 'Iniciar ditado',
        aliases: ['iniciar ditado', 'começar a ditar'],
      },
      {
        action: 'stop_listening',
        phrase: 'Parar de ouvir',
        aliases: ['parar de ouvir', 'parar ditado'],
      },
    ],
  },
  fr: {
    heading: 'Commandes vocales disponibles',
    commands: [
      {
        action: 'create_doc',
        phrase: 'Créer un document',
        aliases: ['créer un document', 'creer un document', 'nouveau document'],
      },
      {
        action: 'open_doc',
        phrase: 'Ouvrir un document',
        aliases: ['ouvrir un document', 'ouvrir document', 'ouvrir un fichier'],
      },
      {
        action: 'start_dictation',
        phrase: 'Démarrer la dictée',
        aliases: ['démarrer la dictée', 'demarrer la dictee', 'commencer à dicter'],
      },
      {
        action: 'stop_listening',
        phrase: "Arrêter d'écouter",
        aliases: ["arrêter d'écouter", "arreter d'ecouter", 'arrêter la dictée'],
      },
    ],
  },
  de: {
    heading: 'Verfügbare Sprachbefehle',
    commands: [
      {
        action: 'create_doc',
        phrase: 'Dokument erstellen',
        aliases: ['dokument erstellen', 'neues dokument'],
      },
      {
        action: 'open_doc',
        phrase: 'Dokument öffnen',
        aliases: ['dokument öffnen', 'dokument oeffnen', 'datei öffnen'],
      },
      {
        action: 'start_dictation',
        phrase: 'Diktat starten',
        aliases: ['diktat starten', 'diktieren starten'],
      },
      {
        action: 'stop_listening',
        phrase: 'Zuhören beenden',
        aliases: ['zuhören beenden', 'diktat beenden', 'stopp'],
      },
    ],
  },
};

function normalizePhrase(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:।"'“”‘’…]+/g, '')
    .replace(/^(please|hey|ok|okay)\s+/i, '')
    .replace(/\s+(please|now)$/i, '')
    .replace(/\s+/g, ' ');
}

export function getHomeVoiceCommands(lang: string): HomeCommandLocale {
  const base = lang.split('-')[0].toLowerCase();
  return HOME_COMMAND_LOCALES[base] ?? HOME_COMMAND_LOCALES.en;
}

export function parseHomeVoiceCommand(
  utterance: string,
  lang: string,
): HomeCommandAction | null {
  const normalized = normalizePhrase(utterance);
  if (!normalized) return null;
  const locale = getHomeVoiceCommands(lang);
  for (const item of locale.commands) {
    if (item.aliases.some((alias) => normalizePhrase(alias) === normalized)) {
      return item.action;
    }
  }
  return null;
}
