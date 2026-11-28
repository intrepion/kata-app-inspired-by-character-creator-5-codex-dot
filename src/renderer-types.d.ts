import type {AnimationClip, BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh} from '../vendor/three.module.min.js';
import type {ColorField, NumericField, Pose} from './project.js';

export type MorphField = Exclude<NumericField, 'height' | 'blinkLeft' | 'blinkRight' | 'gazeHorizontal' | 'gazeVertical' | 'smile' | 'frown' | 'browRaise' | 'browFurrow'>;
export type MorphPair = readonly [string,string];
export type Morphs = Partial<Record<MorphField,MorphPair | string>>;
export type RGBAChannel = 'r' | 'g' | 'b';
export type TintRole = ColorField | 'eyeColor';
type QuaternionData = [number,number,number,number];
type PoseData = readonly string[] & Partial<Record<Pose,Record<string,QuaternionData | {quaternion: QuaternionData}>>>;
export interface HumanManifest {
  model?: string;
  morphs: Morphs;
  materials?: Partial<Record<TintRole,string | string[]>>;
  hairMeshes?: string[];
  skinReference?: string;
  faceTargetY?: number;
  faceTargetZ?: number;
  poses?: PoseData;
  posesRelative?: boolean;
  poseCorrectives?: Partial<Record<Pose,string>>;
  license?: string;
}

export type HumanMesh = Mesh<BufferGeometry, MeshStandardMaterial | MeshStandardMaterial[]> & {
  isSkinnedMesh?: true;
  skeleton?: Skeleton;
};
type RigGeometry = BufferGeometry & {morphAttributes: {position: BufferAttribute[]; normal: BufferAttribute[]}};
export type RigMesh = HumanMesh & {geometry: RigGeometry; morphTargetDictionary: Record<string,number>; morphTargetInfluences: number[]};
export type SkinnedHumanMesh = SkinnedMesh<BufferGeometry,MeshStandardMaterial>;
export interface RigOptions {human: Group; manifest: Pick<HumanManifest,'morphs'>}
export interface MorphMeshLike {
  name?: string;
  morphTargetDictionary?: Record<string,number>;
  morphTargetInfluences?: number[];
}
export type PoseClip = AnimationClip;
export type SceneNode = Object3D;
