// Backend ची वेळ UTC मध्ये येते (शेवटी Z नसतो), म्हणून आपण Z जोडतो
export const formatDateTime = (s) => new Date(s + 'Z').toLocaleString()
export const formatDate = (s) => new Date(s + 'Z').toLocaleDateString()