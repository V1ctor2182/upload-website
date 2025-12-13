declare module 'fit-file-parser' {
  export interface FitSession {
    sport?: string;
    start_time?: Date;
    total_elapsed_time?: number;
    total_timer_time?: number;
    total_distance?: number;
    total_calories?: number;
    avg_heart_rate?: number;
    max_heart_rate?: number;
  }

  export interface FitRecord {
    timestamp?: Date;
    heart_rate?: number;
    position_lat?: number;
    position_long?: number;
    altitude?: number;
    distance?: number;
    speed?: number;
  }

  export interface FitActivity {
    timestamp?: Date;
    total_timer_time?: number;
    num_sessions?: number;
    type?: string;
    event?: string;
    event_type?: string;
  }

  export interface FitParsedData {
    activity?: FitActivity;
    sessions?: FitSession[];
    records?: FitRecord[];
  }

  export class FitParser {
    constructor(options?: any);
    parse(buffer: Buffer, callback: (error: Error | null, data: FitParsedData) => void): void;
  }

  export default FitParser;
}
