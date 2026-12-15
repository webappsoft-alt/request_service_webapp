export interface StoredRecordedVoiceMessage {
  id: string;
  projectId: string;
  blob: Blob;
  waveform: number[];
  durationSec: number;
  transcript: string;
  createdAt: number;
  serverMessageId?: string;
}

export interface VoiceMessageTurn {
  id?: string;
  sender: "user" | "assistant";
  text: string;
  isVoiceMessage?: boolean;
  audioUrl?: string;
  waveform?: number[];
  durationSec?: number;
  createdAt?: string;
}

const DATABASE_NAME = "kitchen-rooms-recorded-voice";
const DATABASE_VERSION = 1;
const STORE_NAME = "recorded-messages";
const PROJECT_INDEX = "projectId";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available in this browser."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex(PROJECT_INDEX, "projectId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Could not open voice message storage."));
    request.onblocked = () =>
      reject(new Error("Voice message storage is blocked by another open tab."));
  });
}

export async function saveRecordedVoiceMessage(
  message: StoredRecordedVoiceMessage,
): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(message);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error || new Error("Could not save the voice message."));
    transaction.onabort = () =>
      reject(transaction.error || new Error("Saving the voice message was aborted."));
  }).finally(() => database.close());
}

export async function updateRecordedVoiceMessage(
  projectId: string,
  id: string,
  patch: Pick<StoredRecordedVoiceMessage, "transcript"> &
    Partial<Pick<StoredRecordedVoiceMessage, "serverMessageId">>,
): Promise<boolean> {
  const database = await openDatabase();
  return new Promise<boolean>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    let updated = false;
    const request = store.get(id);
    request.onsuccess = () => {
      const message = request.result as StoredRecordedVoiceMessage | undefined;
      if (!message || message.projectId !== projectId) return;
      store.put({ ...message, ...patch });
      updated = true;
    };
    request.onerror = () =>
      reject(request.error || new Error("Could not update the voice message."));
    transaction.oncomplete = () => resolve(updated);
    transaction.onerror = () =>
      reject(transaction.error || new Error("Could not update the voice message."));
    transaction.onabort = () =>
      reject(transaction.error || new Error("Updating the voice message was aborted."));
  }).finally(() => database.close());
}

export async function loadRecordedVoiceMessages(
  projectId: string,
): Promise<StoredRecordedVoiceMessage[]> {
  const database = await openDatabase();
  return new Promise<StoredRecordedVoiceMessage[]>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction
      .objectStore(STORE_NAME)
      .index(PROJECT_INDEX)
      .getAll(projectId);
    let messages: StoredRecordedVoiceMessage[] = [];
    request.onsuccess = () => {
      messages = (request.result as StoredRecordedVoiceMessage[]).sort(
        (left, right) => left.createdAt - right.createdAt,
      );
    };
    request.onerror = () =>
      reject(request.error || new Error("Could not load saved voice messages."));
    transaction.oncomplete = () => resolve(messages);
    transaction.onerror = () =>
      reject(transaction.error || new Error("Could not load saved voice messages."));
    transaction.onabort = () =>
      reject(transaction.error || new Error("Loading saved voice messages was aborted."));
  }).finally(() => database.close());
}

export function mergeStoredVoiceMessages<T extends VoiceMessageTurn>(
  turns: T[],
  messages: StoredRecordedVoiceMessage[],
  createAudioUrl: (blob: Blob) => string,
  createTurn: (message: StoredRecordedVoiceMessage, audioUrl: string) => T,
): T[] {
  const merged = [...turns];
  const matchedTurnIndexes = new Set<number>();

  for (const message of messages) {
    let matchIndex = message.serverMessageId
      ? merged.findIndex(
          (turn, index) =>
            !matchedTurnIndexes.has(index) &&
            turn.id === message.serverMessageId &&
            turn.sender === "user" &&
            turn.isVoiceMessage,
        )
      : -1;

    if (matchIndex < 0 && message.transcript.trim()) {
      const matchingIndexes = merged
        .map((turn, index) => ({ turn, index }))
        .filter(
          ({ turn, index }) =>
            !matchedTurnIndexes.has(index) &&
            turn.sender === "user" &&
            turn.isVoiceMessage &&
            turn.text.trim() === message.transcript.trim(),
        );
      matchingIndexes.sort(
        (left, right) => {
          const leftTime = Date.parse(left.turn.createdAt || "");
          const rightTime = Date.parse(right.turn.createdAt || "");
          const leftDistance = Number.isFinite(leftTime)
            ? Math.abs(leftTime - message.createdAt)
            : Number.POSITIVE_INFINITY;
          const rightDistance = Number.isFinite(rightTime)
            ? Math.abs(rightTime - message.createdAt)
            : Number.POSITIVE_INFINITY;
          return leftDistance - rightDistance;
        },
      );
      matchIndex = matchingIndexes[0]?.index ?? -1;
    }

    const audioUrl = createAudioUrl(message.blob);
    if (matchIndex >= 0) {
      matchedTurnIndexes.add(matchIndex);
      merged[matchIndex] = {
        ...merged[matchIndex],
        audioUrl,
        waveform: message.waveform,
        durationSec: message.durationSec,
      };
    } else {
      merged.push(createTurn(message, audioUrl));
    }
  }

  return merged.sort(
    (left, right) =>
      Date.parse(left.createdAt || "") - Date.parse(right.createdAt || ""),
  );
}
