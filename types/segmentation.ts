export interface SegmentationData {
  rooms: Room[];
  walls: Wall[];
  doors: Door[];
  windows: Window[];
  contours: string; // URL к изображению контуров
}

export interface Room {
  id: number;
  class: string;
  bbox: BBox;
  area: number;
  center: Point;
}

export interface Wall {
  id: number;
  start: Point;
  end: Point;
  thickness: number;
}

export interface Door {
  id: number;
  position: Point;
  width: number;
  rotation: number;
}

export interface Window {
  id: number;
  position: Point;
  width: number;
  height: number;
}

export type BBox = [number, number, number, number]; // [x, y, width, height]
export type Point = [number, number]; // [x, y]
