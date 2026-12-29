/** 内容量と水分の割合から水分量を求める計算補助。入力値は保存しない */

function hasAtMostOneDecimal(value: number): boolean {
  return Math.abs(value * 10 - Math.round(value * 10)) < 1e-9;
}

/** 入力欄の値の誤りを返す。未入力の欄は検査しない */
export function getWaterContentInputError(massG: string, percent: string): string | null {
  if (massG !== "" && !(Number(massG) >= 1 && Number(massG) <= 1000)) {
    return "内容量は1〜1000gで入力してください。";
  }
  if (percent !== "" && !(Number(percent) >= 0 && Number(percent) <= 100)) {
    return "水分の割合は0〜100%で入力してください。";
  }
  if ([massG, percent].some((value) => value !== "" && !hasAtMostOneDecimal(Number(value)))) {
    return "小数第1位まで入力してください。";
  }
  return null;
}

/**
 * 水分量（ml）を返す。1g を 1ml とし、小数第1位を四捨五入する。どちらかが未入力か不正なら null。
 * 小数の誤差を避けるため、10倍した整数で計算してから四捨五入する。
 */
export function calcWaterContentMl(massG: string, percent: string): number | null {
  if (massG === "" || percent === "" || getWaterContentInputError(massG, percent) !== null) {
    return null;
  }
  const massTenths = Math.round(Number(massG) * 10);
  const percentTenths = Math.round(Number(percent) * 10);
  return Math.round((massTenths * percentTenths) / 10000);
}
