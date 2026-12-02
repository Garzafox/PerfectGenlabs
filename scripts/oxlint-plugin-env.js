function propertyName(node) {
  if (!node.computed && node.property.type === 'Identifier') return node.property.name
  if (node.computed && node.property.type === 'Literal') return node.property.value
  return undefined
}

function isProcessEnv(node) {
  return node.object.type === 'Identifier' && node.object.name === 'process' && propertyName(node) === 'env'
}

function isImportMetaEnv(node) {
  return (
    node.object.type === 'MetaProperty' &&
    node.object.meta.name === 'import' &&
    node.object.property.name === 'meta' &&
    propertyName(node) === 'env'
  )
}

const noDirectEnv = {
  meta: {
    type: 'problem',
    messages: {
      direct: 'Do not read process.env or import.meta.env here. Import the typed env object from the env module of the runtime.',
    },
    schema: [],
  },
  create(context) {
    return {
      MemberExpression(node) {
        if (isProcessEnv(node) || isImportMetaEnv(node)) context.report({ node, messageId: 'direct' })
      },
    }
  },
}

export default {
  meta: { name: 'genlabs-env' },
  rules: { 'no-direct-env': noDirectEnv },
}
