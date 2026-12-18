import * as XLSX from 'xlsx'
import dayjs from 'dayjs'
import { rectificationStatus } from './format'

/** 把一条检查记录（含教室关联信息）转成导出行 */
function recordToRow(r) {
  const c = r.classrooms || {}
  return {
    检查日期: r.date,
    检查时间: r.created_at ? dayjs(r.created_at).format('HH:mm') : '',
    楼栋: c.building || '',
    教室: `${c.name || c.code || ''}`,
    负责班级: c.classes?.name || '',
    负责老师: c.teachers?.name || '',
    检查结果: r.result,
    扣分项: (r.items || []).join('、'),
    问题描述: r.note || '',
    整改期限: r.deadline || '',
    整改状态: rectificationStatus(r.status, r.deadline),
    检查人: r.inspectors?.name || '',
    照片链接: (r.photos || []).join('；')
  }
}

/** 按筛选结果导出 Excel，列与页面显示一致，照片以链接形式放在最后一列 */
export function exportInspections(rows, filename = '卫生检查记录') {
  const data = rows.map(recordToRow)
  const ws = XLSX.utils.json_to_sheet(data)
  ws['!cols'] = [
    { wch: 12 }, // 检查日期
    { wch: 8 }, // 检查时间
    { wch: 10 }, // 楼栋
    { wch: 14 }, // 教室
    { wch: 12 }, // 负责班级
    { wch: 12 }, // 负责老师
    { wch: 8 }, // 检查结果
    { wch: 20 }, // 扣分项
    { wch: 30 }, // 问题描述
    { wch: 12 }, // 整改期限
    { wch: 10 }, // 整改状态
    { wch: 10 }, // 检查人
    { wch: 60 } // 照片链接
  ]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '检查记录')
  XLSX.writeFile(wb, `${filename}-${dayjs().format('YYYYMMDD-HHmm')}.xlsx`)
}

/** 生成教室批量导入的模板文件 */
export function exportClassroomTemplate() {
  const rows = [
    {
      教室编号: 'A301',
      教室名称: 'A301教室',
      楼栋: '教学楼',
      楼层: '3',
      班级名称: '高一(1)班',
      老师姓名: '王老师'
    },
    {
      教室编号: 'B201',
      教室名称: 'B201教室',
      楼栋: '教学楼',
      楼层: '2',
      班级名称: '高一(2)班',
      老师姓名: '李老师'
    }
  ]
  const ws = XLSX.utils.json_to_sheet(rows)
  ws['!cols'] = [{ wch: 10 }, { wch: 14 }, { wch: 10 }, { wch: 6 }, { wch: 14 }, { wch: 12 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '教室导入模板')
  XLSX.writeFile(wb, '教室批量导入模板.xlsx')
}

/** 解析导入的 xlsx/csv 文件，返回行数组（保留表头列名） */
export async function parseImportFile(file) {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const sheet = wb.Sheets[wb.SheetNames[0]]
  return XLSX.utils.sheet_to_json(sheet, { defval: '' })
}
