export type StationKind = "ps5" | "ps4" | "pc" | "sim";

export type Station = {
  id: string;
  name?: string;
  kind: StationKind;
  ip: string;
  hostname?: string;
};

export type Session = {
  stationId: string;
  customer: string;
  totalMs: number;
  remainingMs: number;
  startedAt: number;
  paused: boolean;
  playerCount?: number;
  startTime?: number | string; // Yeh optional add kar sakte hain
};

export const KIND_LABEL: Record<StationKind, string> = {
  sim: "Racing Sim",
  ps5: "PS5 Console",
  ps4: "PS4 Console",
  pc: "Gaming PC",
};

export const DEFAULT_BRIDGE_URL = "http://127.0.0.1:5000";


export const RATE_PER_HOUR: Record<StationKind, number> = {
  sim: 250,
  ps5: 150,
  ps4: 100,
  pc: 150,
};

export const PRICING_TABLE: Record<string, Record<number, { p30: number; p60: number }>> = {
  ps5_vip: {
    1: { p30: 100, p60: 180 },
    2: { p30: 160, p60: 250 },
    3: { p30: 240, p60: 330 },
    4: { p30: 280, p60: 400 },
  },
  ps5: {
    1: { p30: 80, p60: 150 },
    2: { p30: 120, p60: 200 },
    3: { p30: 180, p60: 300 },
  },
  ps4: {
    1: { p30: 50, p60: 100 },
    2: { p30: 100, p60: 180 },
    3: { p30: 150, p60: 250 },
    4: { p30: 200, p60: 320 },
  },
  pc: {
    1: { p30: 80, p60: 150 },
  },
  sim: {
    1: { p30: 150, p60: 250 },
  },
};

export function calculateDynamicPrice(
  kind: StationKind,
  stationId: string = "",
  players: number = 1,
  totalPlayedMinutes: number = 0
): { amount: number; rateType: string } {
  if (totalPlayedMinutes <= 0) return { amount: 0, rateType: "30m Rate" };

  const isSimulator = kind === "sim" || stationId.startsWith("SIM-");

  if (isSimulator) {
    if (totalPlayedMinutes <= 10) {
      return {
        amount: Math.round((70 / 10) * totalPlayedMinutes),
        rateType: "10m Rate",
      };
    }
    if (totalPlayedMinutes <= 30) {
      return {
        amount: Math.round((150 / 30) * totalPlayedMinutes),
        rateType: "30m Rate",
      };
    }
    return {
      amount: Math.round((250 / 60) * totalPlayedMinutes),
      rateType: "1h Rate",
    };
  }

  const isVip = stationId === "PS5-01" || stationId === "PS5-02";
  const categoryKey = kind === "ps5" && isVip ? "ps5_vip" : kind;
  const category = PRICING_TABLE[categoryKey] ?? PRICING_TABLE["ps5"] ?? {};
  const rates = category[players] ?? category[1] ?? { p30: 0, p60: 0 };

  if (totalPlayedMinutes <= 30) {
    return {
      amount: Math.round((rates.p30 / 30) * totalPlayedMinutes),
      rateType: "30m Rate",
    };
  }

  return {
    amount: Math.round((rates.p60 / 60) * totalPlayedMinutes),
    rateType: "1h Rate",
  };
}

export function calculateSessionCost(
  kind: StationKind,
  playedMinutes: number,
  stationId: string = "",
  players: number = 1
): number {
  return calculateDynamicPrice(kind, stationId, players, playedMinutes).amount;
}

export function buildStations(): Station[] {
  return [
    { id: "SIM-01", name: "Car-Sim-1", kind: "sim", ip: "192.168.1.150" },
    { id: "SIM-02", name: "Car-Sim-2", kind: "sim", ip: "192.168.1.151" },
    { id: "PS5-01", name: "PS5-01", kind: "ps5", ip: "192.168.1.153" },
    { id: "PS5-02", name: "PS5-02", kind: "ps5", ip: "192.168.1.154" },
    { id: "PS5-03", name: "PS5-03", kind: "ps5", ip: "192.168.1.155" },
    { id: "PS5-04", name: "PS5-04", kind: "ps5", ip: "192.168.1.156" },
    { id: "PS4-01", name: "PS4-01", kind: "ps4", ip: "192.168.1.157" },
    { id: "SIM-03", name: "Truck-Sim-1", kind: "pc", ip: "192.168.1.52", hostname: "stranger-pc-3" },
    { id: "PC-01", name: "PC-01", kind: "pc", ip: "192.168.1.50", hostname: "stranger-pc-1" },
    { id: "PC-02", name: "PC-02", kind: "pc", ip: "192.168.1.51", hostname: "stranger-pc-2" },
  ];
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export type ControlPayload = {
  station_id: string;
  action: 
    | "START" 
    | "LOCK" 
    | "EXPIRE"
    | "HOME" 
    | "BACK" 
    | "HDMI" 
    | "HIDE"
    | "UP" 
    | "DOWN" 
    | "LEFT" 
    | "RIGHT" 
    | "OK" 
    | "SLEEP" 
    | "WAKE" 
    | "POWER_OFF" 
    | "POWER_ON"
    | "VOL_UP"
    | "VOL_DOWN"
    | "MUTE";
  ip: string;
  minutes?: number;
};

export async function sendControl(bridgeUrl: string, payload: ControlPayload) {
  if (!bridgeUrl) {
    console.info(`[Offline Mode] Bridge command skipped for ${payload.station_id}: ${payload.action}`);
    return {
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    } as unknown as Response;
  }

  const url = `${bridgeUrl.replace(/\/$/, "")}/api/control`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`Bridge responded ${res.status}`);
    return res;
  } catch (error) {
    return {
      ok: false,
      status: 0,
      json: async () => ({ success: false }),
    } as unknown as Response;
  }
}
