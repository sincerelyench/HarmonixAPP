/**
 * 真实性资料 for ha2. There is no review channel here, so a section is only
 * 「未提交」 or 「已提交待审」. Nothing in this module marks a document verified.
 */

export const PHOTO_MIN = 1;
export const PHOTO_MAX = 15;

export type AuthStatus = "未提交" | "已提交待审";

export interface FileReceipt {
  fileName: string;
  size: number;
  submittedAt: string;
}

export interface AuthenticityState {
  photos: FileReceipt[];
  photoLiveness: FileReceipt | null;
  workWecom: FileReceipt | null;
  workBadge: FileReceipt | null;
  workSocial: FileReceipt | null;
  property: FileReceipt | null;
  appearance: FileReceipt | null;
  vehicle: FileReceipt | null;
  educationFile: FileReceipt | null;
  educationCode: string;
  idCard: FileReceipt | null;
  idFace: FileReceipt | null;
  marriage: FileReceipt | null;
  incomeTaxRecord: FileReceipt | null;
  incomeTaxDetail: FileReceipt | null;
}

export type FileSlotKey = Exclude<
  keyof AuthenticityState,
  "photos" | "educationCode"
>;

export interface AuthSlotView {
  key: string;
  label: string;
  accept: "image" | "video" | "text" | "file";
  present: boolean;
  fileName: string;
}

export interface AuthSectionView {
  id: string;
  title: string;
  summary: string;
  status: AuthStatus;
  steps: string[];
  submit: string[];
  exampleTitle: string;
  exampleLines: string[];
  exampleNote: string;
  photoCount: number | null;
  photoMax: number | null;
  slots: AuthSlotView[];
}

const EXAMPLE_NOTE = "下面是示意，不是官方页面截图。按钮名称以你打开 App 或网站时看到的为准。";

export function emptyAuthenticity(): AuthenticityState {
  return {
    photos: [],
    photoLiveness: null,
    workWecom: null,
    workBadge: null,
    workSocial: null,
    property: null,
    appearance: null,
    vehicle: null,
    educationFile: null,
    educationCode: "",
    idCard: null,
    idFace: null,
    marriage: null,
    incomeTaxRecord: null,
    incomeTaxDetail: null,
  };
}

export function parseAuthenticity(raw: unknown): AuthenticityState {
  const base = emptyAuthenticity();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const record = raw as Record<string, unknown>;
  const fileKeys: FileSlotKey[] = [
    "photoLiveness",
    "workWecom",
    "workBadge",
    "workSocial",
    "property",
    "appearance",
    "vehicle",
    "educationFile",
    "idCard",
    "idFace",
    "marriage",
    "incomeTaxRecord",
    "incomeTaxDetail",
  ];
  for (const key of fileKeys) {
    base[key] = asReceipt(record[key]);
  }
  if (Array.isArray(record.photos)) {
    base.photos = record.photos.map(asReceipt).filter((item): item is FileReceipt => item !== null).slice(0, PHOTO_MAX);
  }
  base.educationCode = typeof record.educationCode === "string" ? record.educationCode.trim().slice(0, 40) : "";
  return base;
}

function asReceipt(raw: unknown): FileReceipt | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const fileName = typeof record.fileName === "string" ? record.fileName.trim() : "";
  const size = typeof record.size === "number" ? record.size : Number(record.size);
  if (!fileName || !Number.isFinite(size) || size <= 0) return null;
  const submittedAt = typeof record.submittedAt === "string" ? record.submittedAt : new Date().toISOString();
  return { fileName: fileName.slice(0, 120), size: Math.round(size), submittedAt };
}

export type AuthOp =
  | { op: "add-photo"; fileName: string; size: number }
  | { op: "remove-photo"; index: number }
  | { op: "set-file"; slot: FileSlotKey; fileName: string; size: number }
  | { op: "clear-file"; slot: FileSlotKey }
  | { op: "set-education-code"; code: string };

export function applyAuthenticityOp(
  state: AuthenticityState,
  op: AuthOp,
  now = new Date().toISOString(),
): { state: AuthenticityState; error: string | null } {
  const next: AuthenticityState = {
    ...state,
    photos: state.photos.map((photo) => ({ ...photo })),
  };
  if (op.op === "add-photo") {
    const receipt = asReceipt({ fileName: op.fileName, size: op.size, submittedAt: now });
    if (!receipt) return { state, error: "请选择一张照片" };
    if (next.photos.length >= PHOTO_MAX) return { state, error: `照片最多 ${PHOTO_MAX} 张` };
    next.photos = [...next.photos, receipt];
    return { state: next, error: null };
  }
  if (op.op === "remove-photo") {
    if (!Number.isInteger(op.index) || op.index < 0 || op.index >= next.photos.length) {
      return { state, error: "没有这张照片" };
    }
    next.photos = next.photos.filter((_, index) => index !== op.index);
    return { state: next, error: null };
  }
  if (op.op === "set-file") {
    const receipt = asReceipt({ fileName: op.fileName, size: op.size, submittedAt: now });
    if (!receipt) return { state, error: "请选择要提交的文件" };
    next[op.slot] = receipt;
    return { state: next, error: null };
  }
  if (op.op === "clear-file") {
    next[op.slot] = null;
    return { state: next, error: null };
  }
  next.educationCode = op.code.trim().slice(0, 40);
  return { state: next, error: null };
}

function filled(slot: FileReceipt | null): boolean {
  return slot !== null;
}

export function sectionStatus(state: AuthenticityState, id: string): AuthStatus {
  switch (id) {
    case "photos":
      return state.photos.length >= PHOTO_MIN &&
        state.photos.length <= PHOTO_MAX &&
        filled(state.photoLiveness)
        ? "已提交待审"
        : "未提交";
    case "work":
      return filled(state.workWecom) || filled(state.workBadge) || filled(state.workSocial)
        ? "已提交待审"
        : "未提交";
    case "property":
      return filled(state.property) ? "已提交待审" : "未提交";
    case "appearance":
      return filled(state.appearance) ? "已提交待审" : "未提交";
    case "vehicle":
      return filled(state.vehicle) ? "已提交待审" : "未提交";
    case "education":
      return filled(state.educationFile) && state.educationCode.length >= 4
        ? "已提交待审"
        : "未提交";
    case "identity":
      return filled(state.idCard) && filled(state.idFace) ? "已提交待审" : "未提交";
    case "marriage":
      return filled(state.marriage) ? "已提交待审" : "未提交";
    case "income":
      return filled(state.incomeTaxRecord) && filled(state.incomeTaxDetail)
        ? "已提交待审"
        : "未提交";
    default:
      return "未提交";
  }
}

function slot(
  key: string,
  label: string,
  accept: AuthSlotView["accept"],
  receipt: FileReceipt | null,
): AuthSlotView {
  return {
    key,
    label,
    accept,
    present: filled(receipt),
    fileName: receipt?.fileName ?? "",
  };
}

export function buildAuthenticityView(state: AuthenticityState): AuthSectionView[] {
  return [
    {
      id: "photos",
      title: "照片",
      summary:
        "最多 15 张，至少 1 张。建议上传生活里多种多样的照片。使用前要打开摄像头录一段录像，和这些照片放在一起比对。当前没有人脸比对服务，提交后只是待审，不会变成已确认本人，也不能把照片当作已核验可用。",
      status: sectionStatus(state, "photos"),
      steps: [
        "选择 1 到 15 张照片。日常、出行、和朋友、兴趣都可以，不要只有同一角度的证件照。",
        "打开摄像头，录一段能看清正脸的短录像。",
        "录像和照片一起提交。少于 1 张、多于 15 张，或没有录像，这一项保持未提交。",
      ],
      submit: ["生活照片 1–15 张", "一段本人录像"],
      exampleTitle: "张数",
      exampleLines: [`已选 ${state.photos.length} 张，上限 ${PHOTO_MAX} 张`, state.photoLiveness ? "已提交录像，待审" : "还没有录像"],
      exampleNote: "没有比对服务时，这里不会出现「已确认本人」。",
      photoCount: state.photos.length,
      photoMax: PHOTO_MAX,
      slots: [
        {
          key: "photos",
          label: "生活照片",
          accept: "image",
          present: state.photos.length > 0,
          fileName: state.photos.map((photo) => photo.fileName).join("、"),
        },
        slot("photoLiveness", "本人录像", "video", state.photoLiveness),
      ],
    },
    {
      id: "work",
      title: "工作认证",
      summary: "用企业微信、工牌或社保其中一种或多种来提交。没有接到这些系统的自动核验。",
      status: sectionStatus(state, "work"),
      steps: [
        "企业微信：打开企业微信，进入自己的个人信息，截一张能看清姓名和所在企业的图。",
        "工牌：拍摄工牌，能看清姓名和单位。",
        "社保：上传社保参保证明或参保记录，能看清姓名和参保单位。",
      ],
      submit: ["以上材料至少一种"],
      exampleTitle: "可以提交的材料",
      exampleLines: ["企业微信个人信息", "工牌", "社保参保证明"],
      exampleNote: EXAMPLE_NOTE,
      photoCount: null,
      photoMax: null,
      slots: [
        slot("workWecom", "企业微信", "image", state.workWecom),
        slot("workBadge", "工牌", "image", state.workBadge),
        slot("workSocial", "社保", "file", state.workSocial),
      ],
    },
    {
      id: "property",
      title: "房产认证",
      summary: "上传房产证照片。没有不动产登记核验，提交后是待审。",
      status: sectionStatus(state, "property"),
      steps: ["拍摄或上传房产证，能看清权利人和坐落。"],
      submit: ["房产证照片"],
      exampleTitle: "房产证上希望能看清",
      exampleLines: ["权利人", "坐落"],
      exampleNote: EXAMPLE_NOTE,
      photoCount: null,
      photoMax: null,
      slots: [slot("property", "房产证", "image", state.property)],
    },
    {
      id: "appearance",
      title: "外貌认证",
      summary: "上传一张能看清当前样貌的照片。没有自动容貌打分，提交后是待审。",
      status: sectionStatus(state, "appearance"),
      steps: ["上传一张近期、能看清五官的照片。"],
      submit: ["当前样貌照片"],
      exampleTitle: "",
      exampleLines: [],
      exampleNote: "",
      photoCount: null,
      photoMax: null,
      slots: [slot("appearance", "样貌照片", "image", state.appearance)],
    },
    {
      id: "vehicle",
      title: "车产认证",
      summary: "上传车辆行驶证照片。没有车管所核验，提交后是待审。",
      status: sectionStatus(state, "vehicle"),
      steps: ["拍摄或上传行驶证，能看清号牌号码和所有人。"],
      submit: ["行驶证照片"],
      exampleTitle: "行驶证上希望能看清",
      exampleLines: ["号牌号码", "所有人"],
      exampleNote: EXAMPLE_NOTE,
      photoCount: null,
      photoMax: null,
      slots: [slot("vehicle", "行驶证", "image", state.vehicle)],
    },
    {
      id: "education",
      title: "学历认证",
      summary:
        "按学信网的常见做法，提交《教育部学历证书电子注册备案表》和表上的在线验证码。这里没有接上学信网，提交后是待审。",
      status: sectionStatus(state, "education"),
      steps: [
        "打开中国高等教育学生信息网（学信网）www.chsi.com.cn，或打开「学信网」App，登录学信档案。",
        "在学历查询相关服务里找到《教育部学历证书电子注册备案表》。菜单名称以你打开时看到的为准，找到这份备案表或它的在线验证码即可。",
        "申请并打开备案表。表上会有在线验证码。",
      ],
      submit: ["备案表（PDF 或能看清全文的截图、照片）", "备案表上的在线验证码"],
      exampleTitle: "备案表示意",
      exampleLines: ["教育部学历证书电子注册备案表", "姓名：……", "学历证书编号：……", "在线验证码：1234567890AB"],
      exampleNote: EXAMPLE_NOTE,
      photoCount: null,
      photoMax: null,
      slots: [
        slot("educationFile", "学历备案表", "file", state.educationFile),
        {
          key: "educationCode",
          label: "在线验证码",
          accept: "text",
          present: state.educationCode.length >= 4,
          fileName: state.educationCode,
        },
      ],
    },
    {
      id: "identity",
      title: "身份证实名认证",
      summary:
        "先上传身份证，再打开摄像头做人脸识别。没有接上身份证核验和活体检测，两样都提交后仍是待审，不会变成已通过。",
      status: sectionStatus(state, "identity"),
      steps: [
        "上传身份证人像面，能看清姓名和公民身份号码。",
        "打开摄像头，拍一张正脸或录一段正对镜头的短视频，作为人脸材料。",
      ],
      submit: ["身份证人像面", "人脸照片或录像"],
      exampleTitle: "",
      exampleLines: [],
      exampleNote: "没有核验服务时，不会显示已通过。",
      photoCount: null,
      photoMax: null,
      slots: [
        slot("idCard", "身份证人像面", "image", state.idCard),
        slot("idFace", "人脸材料", "video", state.idFace),
      ],
    },
    {
      id: "marriage",
      title: "婚姻状态认证",
      summary: "上传能说明当前婚姻状态的材料。没有民政核验，提交后是待审。",
      status: sectionStatus(state, "marriage"),
      steps: ["上传你愿意提交的婚姻状态材料，例如婚姻登记材料的照片或扫描件。"],
      submit: ["婚姻状态材料"],
      exampleTitle: "",
      exampleLines: [],
      exampleNote: "",
      photoCount: null,
      photoMax: null,
      slots: [slot("marriage", "婚姻状态材料", "file", state.marriage)],
    },
    {
      id: "income",
      title: "收入认证",
      summary:
        "从「个人所得税」App 提交两类文件：纳税记录，以及收入纳税明细。文件上要能看清纳税人名称、记录期间、收入合计、纳税金额。没有税务核验，两份都提交后才是待审。",
      status: sectionStatus(state, "income"),
      steps: [
        "打开「个人所得税」App 并登录。",
        "在首页或办税功能中找到「纳税记录」和「收入纳税明细」。这两个是功能名称；中间如果还有一层入口，以你打开 App 后实际看到的文案为准。",
        "打开「纳税记录」，查看或开具一段时间的记录并保存。",
        "打开「收入纳税明细」，查询同一段时间的明细并保存。",
      ],
      submit: [
        "纳税记录",
        "收入纳税明细（也有人叫收入纳税证明，请提交这份明细）",
        "两份都能看清：纳税人名称、记录期间、收入合计、纳税金额",
      ],
      exampleTitle: "文件上应有的内容（示意）",
      exampleLines: [
        "纳税人名称：张三",
        "记录期间：2024年1月—2024年12月",
        "收入合计：120000.00 元",
        "纳税金额：3480.00 元",
      ],
      exampleNote: EXAMPLE_NOTE,
      photoCount: null,
      photoMax: null,
      slots: [
        slot("incomeTaxRecord", "纳税记录", "file", state.incomeTaxRecord),
        slot("incomeTaxDetail", "收入纳税明细", "file", state.incomeTaxDetail),
      ],
    },
  ];
}
