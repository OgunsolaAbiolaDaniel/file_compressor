CC ?= gcc
CFLAGS ?= -O2 -Wall -Wextra
LDFLAGS ?= -lz
TARGET ?= ../compressor/bin/file_compressor

all: $(TARGET)

$(TARGET): compressor.c
	@mkdir -p $(dir $(TARGET))
	$(CC) $(CFLAGS) $< -o $@ $(LDFLAGS)

clean:
	$(RM) $(TARGET)

.PHONY: all clean
