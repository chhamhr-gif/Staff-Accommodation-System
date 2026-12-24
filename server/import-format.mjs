import { residentTypes, positions, modes } from './housing.mjs'
// Field order is shared by the download, the CSV reader, the review table and the API.
export const maxRows = 2000
export const maxSize = 5 * 1024 * 1024
export const sheets = {
  Rooms: {
    title: 'បន្ទប់',
    hint: [
      'ជ្រើសរើសភូមិ ហើយប្រើលេខបន្ទប់មិនស្ទួននៅគ្រប់ភូមិ។',
      'Select a village. Room numbers must be unique across all villages.',
    ],
    cols: [
      ['Village', 'ភូមិ', true, 41, 'village'],
      ['Room number', 'លេខបន្ទប់', true, 25],
      ['Capacity', 'ចំណុះ', true, 21, [1, 200]],
      ['Status', 'ស្ថានភាព', false, 25, ['Active', 'Offline']],
    ],
    example: ['ភូមិសប្បាយ', 'A-05', 3, 'Active'],
  },
  Employees: {
    title: 'បុគ្គលិក',
    hint: [
      'រក្សាលេខទូរស័ព្ទជាអត្ថបទ។ អាចដាក់រូបតាមអត្តលេខបន្ទាប់ពីនាំចូល។',
      'Use text for both phone numbers. Upload photos by Employee ID or Photo File after import.',
    ],
    cols: [
      ['Employee ID', 'អត្តលេខបុគ្គលិក', true, 23],
      ['Full name', 'ឈ្មោះពេញ', true, 31],
      ['Username', 'ឈ្មោះអ្នកប្រើ', true, 26],
      ['Business unit', 'អង្គភាព', false, 26],
      ['Department', 'នាយកដ្ឋាន', false, 24],
      ['Resident type', 'ប្រភេទអ្នកស្នាក់នៅ', true, 30, residentTypes],
      ['Position', 'មុខតំណែង', true, 53, positions],
      ['Khmer name', 'ឈ្មោះខ្មែរ', false, 30],
      ['English name', 'ឈ្មោះអង់គ្លេស', false, 30],
      ['Contact Number', 'លេខទូរស័ព្ទ', false, 27],
      ['Emergency Contact Number', 'លេខទំនាក់ទំនងបន្ទាន់', false, 37],
      ['Photo File', 'ឯកសាររូបថត', false, 27],
    ],
    example: [
      'TEST-001',
      'បុគ្គលិកសាកល្បង',
      'sample.staff01',
      'Kirirom',
      'Housekeeping',
      'Management',
      'Section or Department Head',
      'បុគ្គលិកសាកល្បង',
      'Sample Employee',
      '010000001',
      '+85510000002',
      'TEST-001.jpg',
    ],
  },
  Stays: {
    title: 'ការស្នាក់នៅ',
    hint: [
      'ប្រើលេខបន្ទប់ផ្ទាល់។ ជ្រើស Private សម្រាប់អ្នកមានសិទ្ធិស្នាក់នៅម្នាក់ឯងក្នុងបន្ទប់ទំនេរ។',
      'For private occupancy, use an eligible position, an empty room and zero extra family members.',
    ],
    cols: [
      ['Stay ID', 'លេខស្នាក់នៅ', true, 20],
      ['Employee ID', 'អត្តលេខបុគ្គលិក', true, 23],
      ['Room number', 'លេខបន្ទប់', true, 23],
      ['Check-in', 'ថ្ងៃចូល', true, 19, 'date'],
      ['Check-out', 'ថ្ងៃចេញ', false, 19, 'date'],
      ['Extra family', 'សមាជិកបន្ថែម', false, 21, [0, 30]],
      ['Exit reason', 'មូលហេតុចេញ', false, 28],
      ['Occupancy', 'របៀបស្នាក់នៅ', false, 25, modes],
    ],
    example: ['ST-0001', 'TEST-001', 'A-05', '2026-12-01', '', 0, '', 'Private'],
  },
  Keys: {
    title: 'សោបន្ទប់',
    hint: [
      'បំពេញកាលបរិច្ឆេទបញ្ចប់សម្រាប់សោដែលបានសង ឬបាត់។',
      'Enter an end date for a returned or lost key. Leave it blank for an issued key.',
    ],
    cols: [
      ['Issue ID', 'លេខប្រគល់សោ', true, 23],
      ['Stay ID', 'លេខស្នាក់នៅ', true, 20],
      ['Key number', 'លេខសោ', true, 23],
      ['Issued on', 'ថ្ងៃប្រគល់', true, 22, 'date'],
      ['Key status', 'ស្ថានភាពសោ', true, 22, ['Issued', 'Returned', 'Lost']],
      ['End date', 'ថ្ងៃសង ឬបាត់', false, 24, 'date'],
    ],
    example: ['KI-0001', 'ST-0001', 'A-05-K1', '2026-12-01', 'Issued', ''],
  },
  Inventory: {
    title: 'សម្ភារៈក្នុងបន្ទប់',
    hint: [
      'សម្ភារៈមួយឈ្មោះក្នុងបន្ទប់មួយ ត្រូវបញ្ចូលតែមួយជួរ។',
      'Enter each item once per room. Use Quantity for the total number of units.',
    ],
    cols: [
      ['Record ID', 'លេខកំណត់ត្រា', true, 24],
      ['Room number', 'លេខបន្ទប់', true, 21],
      ['Item', 'ឈ្មោះសម្ភារៈ', true, 36],
      ['Quantity', 'ចំនួន', true, 18, [1, 5000]],
      ['Condition', 'ស្ថានភាព', true, 25, ['Good', 'Damaged', 'Replaced']],
      ['Counted on', 'ថ្ងៃត្រួតពិនិត្យ', false, 22, 'date'],
    ],
    example: ['IN-0001', 'A-05', 'កង្ហារជាប់ជញ្ជាំង', 1, 'Good', '2026-12-01'],
  },
}
export const sheetNames = Object.keys(sheets)
export const permitted = (role, name) =>
  role === 'admin' || (role === 'officer' && ['Rooms', 'Inventory', 'Keys'].includes(name))
export const blankFile = 'Staff_Accommodation_Import_Template.xlsx'
export const sampleFile = 'Staff_Accommodation_Import_Sample.xlsx'
