
export function loadData(key, fallback) {
  try {
    const savedData = localStorage.getItem(key)

    if (savedData === null) {
      return fallback
    }

    const parsedData = JSON.parse(savedData)

    // Ensure saved data has the expected basic structure.
    if (Array.isArray(fallback) && !Array.isArray(parsedData)) {
      console.warn('Invalid stored data format. Using fallback.')
      return fallback
    }

    if (
      fallback !== null &&
      typeof fallback === 'object' &&
      !Array.isArray(fallback) &&
      (
        parsedData === null ||
        typeof parsedData !== 'object' ||
        Array.isArray(parsedData)
      )
    ) {
      console.warn('Invalid stored data format. Using fallback.')
      return fallback
    }

    return parsedData
  } catch (error) {
    console.error('Unable to load stored data.')
    return fallback
  }
}

export function saveData(key, data) {
  try {
    const serializedData = JSON.stringify(data)

    if (serializedData === undefined) {
      console.error('Unable to save data: Invalid format.')
      return false
    }

    localStorage.setItem(key, serializedData)
    return true
  } catch (error) {
    console.error('Unable to save stored data.')
    return false
  }
}
