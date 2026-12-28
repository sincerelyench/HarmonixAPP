/**
 * 真实性资料 for ha2. A stored file needs a real file id from the upload
 * table. Photo use is allowed only after a face-compare service returns a
 * match. With no service, the section stays 「已提交待审」.
 */

export const PHOTO_MIN = 1;
export const PHOTO_MAX = 15;

export type AuthStatus = "未提交" | "已提交待审" | "比对通过";

export interface FileReceipt {
  fileId: string;
  fileName: string;
  size: number;
  mime: string;
  submittedAt: string;
}

export interface PhotoComparison {
  available: boolean;
  matched: boolean;
  detail: string;
  checkedAt: string;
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
  photoComparison: PhotoComparison | null;
}

export type FileSlotKey = Exclude<
  keyof AuthenticityState,
  "photos" | "educationCode" | "photoComparison"
>;

export interface AuthSlotView {
  key: string;
  label: string;
  accept: "image" | "video" | "camera" | "text" | "file";
  present: boolean;
  fileName: string;
  files: { id: string; name: string; mime: string }[];
  action: string;
  guide: string;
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
    photoComparison: null,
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
  base.photoComparison = asComparison(record.photoComparison);
  return base;
}

function asComparison(raw: unknown): PhotoComparison | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.detail !== "string" || !record.detail.trim()) return null;
  const available = record.available === true;
  return {
    available,
    matched: available && record.matched === true,
    detail: record.detail.trim().slice(0, 300),
    checkedAt: typeof record.checkedAt === "string" ? record.checkedAt : "",
  };
}

function asReceipt(raw: unknown): FileReceipt | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const fileId = typeof record.fileId === "string" ? record.fileId.trim() : "";
  const fileName = typeof record.fileName === "string" ? record.fileName.trim() : "";
  const size = typeof record.size === "number" ? record.size : Number(record.size);
  const mime = typeof record.mime === "string" ? record.mime.trim() : "";
  if (!fileId || !fileName || !mime || !Number.isFinite(size) || size <= 0) return null;
  const submittedAt = typeof record.submittedAt === "string" ? record.submittedAt : new Date().toISOString();
  return { fileId: fileId.slice(0, 80), fileName: fileName.slice(0, 120), size: Math.round(size), mime: mime.slice(0, 80), submittedAt };
}

export type AuthOp =
  | { op: "add-photo"; fileName: string; size: number; fileId: string; mime: string }
  | { op: "remove-photo"; index: number }
  | { op: "set-file"; slot: FileSlotKey; fileName: string; size: number; fileId: string; mime: string }
  | { op: "clear-file"; slot: FileSlotKey }
  | { op: "set-education-code"; code: string }
  | { op: "set-comparison"; comparison: PhotoComparison | null };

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
    const receipt = asReceipt({ fileName: op.fileName, size: op.size, fileId: op.fileId, mime: op.mime, submittedAt: now });
    if (!receipt) return { state, error: "请选择一张照片" };
    if (next.photos.length >= PHOTO_MAX) return { state, error: `照片最多 ${PHOTO_MAX} 张` };
    next.photos = [...next.photos, receipt];
    next.photoComparison = null;
    return { state: next, error: null };
  }
  if (op.op === "remove-photo") {
    if (!Number.isInteger(op.index) || op.index < 0 || op.index >= next.photos.length) {
      return { state, error: "没有这张照片" };
    }
    next.photos = next.photos.filter((_, index) => index !== op.index);
    next.photoComparison = null;
    return { state: next, error: null };
  }
  if (op.op === "set-file") {
    const receipt = asReceipt({ fileName: op.fileName, size: op.size, fileId: op.fileId, mime: op.mime, submittedAt: now });
    if (!receipt) return { state, error: "请选择要提交的文件" };
    next[op.slot] = receipt;
    if (op.slot === "photoLiveness") next.photoComparison = null;
    return { state: next, error: null };
  }
  if (op.op === "clear-file") {
    next[op.slot] = null;
    if (op.slot === "photoLiveness") next.photoComparison = null;
    return { state: next, error: null };
  }
  if (op.op === "set-comparison") {
    next.photoComparison = op.comparison;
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
    case "photos": {
      const ready =
        state.photos.length >= PHOTO_MIN &&
        state.photos.length <= PHOTO_MAX &&
        filled(state.photoLiveness);
      if (!ready) return "未提交";
      if (state.photoComparison?.available === true && state.photoComparison.matched === true) {
        return "比对通过";
      }
      return "已提交待审";
    }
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
  action: string,
  guide: string,
): AuthSlotView {
  return {
    key,
    label,
    accept,
    present: filled(receipt),
    fileName: receipt?.fileName ?? "",
    files: receipt ? [{ id: receipt.fileId, name: receipt.fileName, mime: receipt.mime }] : [],
    action,
    guide,
  };
}

export function buildAuthenticityView(state: AuthenticityState): AuthSectionView[] {
  return [
    {
      id: "photos",
      title: "照片",
      summary: state.photoComparison?.matched
        ? "比对服务确认这些生活照片和本人录像是同一人。这些照片可以使用。"
        : "最多 15 张，至少 1 张。建议用这些照片体现自己的生活。比对确认是本人之后，这些照片才能使用。没有比对服务时不会标成已通过。",
      status: sectionStatus(state, "photos"),
      steps: [
        "选择 1 到 15 张照片。日常、出行、和朋友、兴趣都可以，不要只有同一角度的证件照。",
        "打开摄像头，录一段能看清正脸的短录像。",
        "录像和照片一起提交。少于 1 张、多于 15 张，或没有录像，这一项保持未提交。",
      ],
      submit: ["生活照片 1–15 张", "一段本人录像"],
      exampleTitle: "张数",
      exampleLines: [
        `已保存 ${state.photos.length} 张，上限 ${PHOTO_MAX} 张`,
        state.photoLiveness ? "录像已保存" : "还没有录像",
        state.photoComparison?.detail || "还没有和真人比对",
      ],
      exampleNote: "没有比对服务时，这里不会出现「比对通过」，照片也不能使用。",
      photoCount: state.photos.length,
      photoMax: PHOTO_MAX,
      slots: [
        {
          key: "photos",
          label: "生活照片",
          accept: "image",
          present: state.photos.length > 0,
          fileName: state.photos.map((photo) => photo.fileName).join("、"),
          files: state.photos.map((photo) => ({ id: photo.fileId, name: photo.fileName, mime: photo.mime })),
          action: "选择要使用的生活照片",
          guide: "这一步只收照片，1 到 15 张。用日常、出行、和朋友、兴趣的照片体现自己的生活。照片要等本人录像比对确认是同一人之后才能使用。没有比对服务时不会标成已通过。",
        },
        slot(
          "photoLiveness",
          "本人录像",
          "video",
          state.photoLiveness,
          "打开摄像头，录一段用来比对的录像",
          "必须打开前置摄像头现录，不能从相册选一段旧视频。录像和上面的照片放在一起比对。没有人脸比对服务时，交齐也只是待审，照片不能当作已核验可用。",
        ),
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
        slot("workWecom", "企业微信", "image", state.workWecom, "提交企业微信个人信息截图", "打开企业微信，进入自己的个人信息，截一张能看清姓名和所在企业的图。三种里至少交一种。"),
        slot("workBadge", "工牌", "image", state.workBadge, "拍摄工牌", "拍工牌，能看清姓名和单位。可以和企业微信或社保一起交，也可以只交这一张。"),
        slot("workSocial", "社保", "file", state.workSocial, "上传社保参保证明", "上传社保参保证明或参保记录，能看清姓名和参保单位。"),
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
      slots: [slot("property", "房产证", "image", state.property, "拍摄房产证", "只收房产证照片，要能看清权利人和坐落。没有不动产登记核验。")],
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
      slots: [slot("appearance", "样貌照片", "image", state.appearance, "上传近期样貌照片", "一张能看清当前五官的照片。不打容貌分。照片真人比对在「照片」那一项，不在这里。")],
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
      slots: [slot("vehicle", "行驶证", "image", state.vehicle, "拍摄行驶证", "只收行驶证照片，要能看清号牌号码和所有人。没有车管所核验。")],
    },
    {
      id: "education",
      title: "学历认证",
      summary:
        "按学信网的常见做法，提交《教育部学历证书电子注册备案表》和表上的在线验证码。这里没有接上学信网，提交后是待审。",
      status: sectionStatus(state, "education"),
      steps: [
        "打开中国高等教育学生信息网 www.chsi.com.cn，或打开「学信网」App，登录后进入学信档案。",
        "在学历查询里找到《教育部学历证书电子注册备案表》。中间如果还有一层入口，以你打开后看到的名称为准，找到这份备案表或表上的在线验证码即可。",
        "申请并打开备案表。在线验证码印在这份备案表上。两样都要交：备案表，以及这个验证码。",
      ],
      submit: ["备案表（PDF 或能看清全文的截图、照片）", "备案表上的在线验证码"],
      exampleTitle: "备案表示意",
      exampleLines: ["教育部学历证书电子注册备案表", "姓名：……", "学历证书编号：……", "在线验证码：1234567890AB"],
      exampleNote: EXAMPLE_NOTE,
      photoCount: null,
      photoMax: null,
      slots: [
        slot(
          "educationFile",
          "学历备案表",
          "file",
          state.educationFile,
          "上传《教育部学历证书电子注册备案表》",
          "交 PDF，或一张能看清全文的截图、照片。这不是普通毕业证照片。",
        ),
        {
          key: "educationCode",
          label: "在线验证码",
          accept: "text",
          present: state.educationCode.length >= 4,
          fileName: state.educationCode,
          files: [],
          action: "填写备案表上的在线验证码",
          guide: "验证码在你刚拿到的备案表上。只填这串码，不要另写一份说明。",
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
        slot("idCard", "身份证人像面", "image", state.idCard, "先上传身份证人像面", "拍或上传人像面，能看清姓名和公民身份号码。先做这一步，再做人脸。"),
        slot("idFace", "人脸识别", "camera", state.idFace, "再打开摄像头做人脸识别", "必须打开前置摄像头拍正脸，不能从相册选。没有身份证核验和活体检测，两步都交了也只是待审。"),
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
      slots: [slot("marriage", "婚姻状态材料", "file", state.marriage, "上传婚姻状态材料", "上传你愿意提交的婚姻登记材料照片或扫描件。没有民政核验。")],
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
        slot("incomeTaxRecord", "纳税记录", "file", state.incomeTaxRecord, "上传「个人所得税」App 里的纳税记录", "只收「纳税记录」这一份。上面要能看清纳税人名称、记录期间、收入合计、纳税金额。"),
        slot("incomeTaxDetail", "收入纳税明细", "file", state.incomeTaxDetail, "上传「个人所得税」App 里的收入纳税明细", "只收「收入纳税明细」，不要用别的收入证明代替。两份都交了才是待审。下面的四行是示意，不是税务截图。"),
      ],
    },
  ];
}
