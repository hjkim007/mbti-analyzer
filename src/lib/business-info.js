/**
 * 사업자·상품 기본 정보의 단일 출처.
 *
 * 하단 푸터(SiteFooter)와 이용약관(/terms)·개인정보처리방침(/privacy)·
 * 환불 및 취소 규정(/refund) 페이지가 모두 이 파일을 읽는다.
 * 값이 바뀌면 이 파일만 수정하면 전체에 반영된다.
 *
 * ⚠️ 사업자등록증·통신판매업신고증 기준으로 확인된 값만 넣는다. (임의 값 금지)
 */
/** 회사명 (클라이언트에서도 쓸도 수 있도록 분리) */
export const COMPANY_NAME = "엘크리 컴퍼니";

export const BUSINESS_INFO = {
  /** 서비스(상호와 별개인 앱 이름) */
  serviceName: "카톡 MBTI 스캐너",
  /** 상호명 */
  companyName: COMPANY_NAME,
  /** 대표자명 */
  representative: "김현주",
  /** 사업자등록번호 */
  businessNumber: "214-35-00921",
  /** 통신판매업신고번호 */
  mailOrderNumber: "제 2020-경남김해-1028 호",
  /** 사업장 소재지 */
  address: "경상남도 김해시 주촌면 선지로 85, 112동 404호 (김해센텀큐시티)",
  /** 고객센터 전화번호 */
  phone: "070-5277-6609",
  /** 고객센터 이메일 */
  email: "lcree2026@gmail.com",
};

/**
 * 고객센터 운영시간.
 * 푸터(SiteFooter)의 고객센터 영역에서 사용한다.
 * - 평일 10:00 ~ 16:00 (월~금)
 * - 점심시간 12:00 ~ 13:00
 * - 주말·공휴일 휴무
 */
export const BUSINESS_HOURS = {
  weekday: { label: "평일", time: "10:00 ~ 16:00", days: "월~금" },
  lunch: { label: "점심시간", time: "12:00 ~ 13:00" },
  closedNote: "*주말, 공휴일 휴무",
};

/** 유료 상품 정보 (결제 화면·환불 규정에서 공통 사용) */
export const PRODUCT_INFO = {
  orderName: "카톡 MBTI 분석 1회",
  /** 프리미엄 리포트 1회 가격 (원, 부가세 포함) */
  price: 1900,
};

/**
 * 사업장 상세 주소(동·호)를 화면에 그대로 표시할지 여부.
 * - true  : 사업자등록증 주소 전체 표시
 * - false : 번지까지만 표시 (예: "경상남도 김해시 주촌면 선지로 85")
 *   → 상세 동·호와 건물명(괄호)은 표시하지 않는다.
 * 개인사업자의 자택 호수 노출을 피하려면 false 로 바꾸면 된다.
 */
export const SHOW_DETAIL_ADDRESS = false;

/** 화면·문서에 표시할 사업장 주소 */
export function getPublicAddress() {
  if (SHOW_DETAIL_ADDRESS) return BUSINESS_INFO.address;
  return BUSINESS_INFO.address
    .replace(/,\s*\d+\s*동\s*\d+\s*호/, "") // 상세 동·호 제거
    .replace(/\s*\([^)]*\)\s*$/, "") // 끝의 건물명(괄호) 제거
    .trim();
}

/** 법적 고지 문서 목록 — 푸터·문서 하단 이동 링크에 사용 */
export const LEGAL_DOCS = [
  { href: "/terms", label: "이용약관" },
  { href: "/privacy", label: "개인정보처리방침" },
  { href: "/refund", label: "환불 및 취소 규정" },
];

/** 공정거래위원회 사업자정보 확인 (통신판매사업자 공개 조회) */
export const FTC_CHECK_URL = `https://www.ftc.go.kr/bizCommPop.do?wrkr_no=${BUSINESS_INFO.businessNumber.replace(
  /[^0-9]/g,
  "",
)}`;
