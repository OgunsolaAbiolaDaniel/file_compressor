#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <zlib.h>

#define BUFFER_SIZE 32768

#define LOCAL_FILE_HEADER_SIGNATURE 0x04034b50
#define DATA_DESCRIPTOR_SIGNATURE 0x08074b50
#define CENTRAL_DIR_SIGNATURE 0x02014b50
#define END_OF_CENTRAL_DIR_SIGNATURE 0x06054b50

static void usage(const char *program_name) {
    fprintf(stderr, "Usage: %s <input_file> <output_zip> [level 0-9]\n", program_name);
}

static void write_le16(FILE *file, uint16_t value) {
    unsigned char buf[2];
    buf[0] = (unsigned char)(value & 0xFF);
    buf[1] = (unsigned char)((value >> 8) & 0xFF);
    fwrite(buf, 1, 2, file);
}

static void write_le32(FILE *file, uint32_t value) {
    unsigned char buf[4];
    buf[0] = (unsigned char)(value & 0xFF);
    buf[1] = (unsigned char)((value >> 8) & 0xFF);
    buf[2] = (unsigned char)((value >> 16) & 0xFF);
    buf[3] = (unsigned char)((value >> 24) & 0xFF);
    fwrite(buf, 1, 4, file);
}

static char *copy_basename(const char *path) {
    const char *last_slash = strrchr(path, '/');
#ifdef _WIN32
    const char *last_backslash = strrchr(path, '\\');
    if (!last_slash || (last_backslash && last_backslash > last_slash)) {
        last_slash = last_backslash;
    }
#endif
    const char *name = last_slash ? last_slash + 1 : path;
    size_t len = strlen(name);
    char *copy = malloc(len + 1);
    if (!copy) {
        return NULL;
    }
    memcpy(copy, name, len + 1);
    return copy;
}

static int compress_to_zip(const char *input_path, const char *output_path, int level) {
    FILE *source = fopen(input_path, "rb");
    if (!source) {
        fprintf(stderr, "Unable to open input file %s: %s\n", input_path, strerror(errno));
        return EXIT_FAILURE;
    }

    FILE *dest = fopen(output_path, "wb");
    if (!dest) {
        fprintf(stderr, "Unable to open output file %s: %s\n", output_path, strerror(errno));
        fclose(source);
        return EXIT_FAILURE;
    }

    char *file_name = copy_basename(input_path);
    if (!file_name) {
        fprintf(stderr, "Failed to allocate memory for file name\n");
        fclose(source);
        fclose(dest);
        return EXIT_FAILURE;
    }
    uint16_t file_name_len = (uint16_t)strlen(file_name);

    long local_header_offset = ftell(dest);

    write_le32(dest, LOCAL_FILE_HEADER_SIGNATURE);
    write_le16(dest, 20);          // version needed
    write_le16(dest, 0x0008);      // general purpose bit flag (data descriptor)
    write_le16(dest, 8);           // compression method (deflate)
    write_le16(dest, 0);           // mod time
    write_le16(dest, 0);           // mod date
    write_le32(dest, 0);           // CRC placeholder
    write_le32(dest, 0);           // compressed size placeholder
    write_le32(dest, 0);           // uncompressed size placeholder
    write_le16(dest, file_name_len);
    write_le16(dest, 0);           // extra field length
    fwrite(file_name, 1, file_name_len, dest);

    z_stream stream;
    memset(&stream, 0, sizeof(stream));

    int ret = deflateInit2(&stream, level, Z_DEFLATED, -MAX_WBITS, 8, Z_DEFAULT_STRATEGY);
    if (ret != Z_OK) {
        fprintf(stderr, "Failed to initialize zlib: %d\n", ret);
        free(file_name);
        fclose(source);
        fclose(dest);
        return EXIT_FAILURE;
    }

    unsigned char in_buffer[BUFFER_SIZE];
    unsigned char out_buffer[BUFFER_SIZE];
    uint32_t crc = crc32(0L, Z_NULL, 0);
    uint32_t uncompressed = 0;
    uint32_t compressed = 0;

    int flush;
    do {
        size_t read_bytes = fread(in_buffer, 1, sizeof(in_buffer), source);
        if (ferror(source)) {
            fprintf(stderr, "Error reading from %s\n", input_path);
            deflateEnd(&stream);
            free(file_name);
            fclose(source);
            fclose(dest);
            return EXIT_FAILURE;
        }

        flush = feof(source) ? Z_FINISH : Z_NO_FLUSH;
        stream.next_in = in_buffer;
        stream.avail_in = (uInt)read_bytes;

        crc = crc32(crc, in_buffer, (uInt)read_bytes);
        uncompressed += (uint32_t)read_bytes;

        do {
            stream.next_out = out_buffer;
            stream.avail_out = sizeof(out_buffer);
            ret = deflate(&stream, flush);
            if (ret == Z_STREAM_ERROR) {
                fprintf(stderr, "Deflate stream error\n");
                deflateEnd(&stream);
                free(file_name);
                fclose(source);
                fclose(dest);
                return EXIT_FAILURE;
            }
            size_t have = sizeof(out_buffer) - stream.avail_out;
            if (have > 0) {
                if (fwrite(out_buffer, 1, have, dest) != have) {
                    fprintf(stderr, "Write error on %s\n", output_path);
                    deflateEnd(&stream);
                    free(file_name);
                    fclose(source);
                    fclose(dest);
                    return EXIT_FAILURE;
                }
                compressed += (uint32_t)have;
            }
        } while (stream.avail_out == 0);
    } while (flush != Z_FINISH);

    deflateEnd(&stream);

    write_le32(dest, DATA_DESCRIPTOR_SIGNATURE);
    write_le32(dest, crc);
    write_le32(dest, compressed);
    write_le32(dest, uncompressed);

    long central_dir_offset = ftell(dest);

    write_le32(dest, CENTRAL_DIR_SIGNATURE);
    write_le16(dest, 0x0014);      // version made by
    write_le16(dest, 0x0014);      // version needed
    write_le16(dest, 0x0008);      // general purpose bit flag
    write_le16(dest, 8);           // compression method
    write_le16(dest, 0);
    write_le16(dest, 0);
    write_le32(dest, crc);
    write_le32(dest, compressed);
    write_le32(dest, uncompressed);
    write_le16(dest, file_name_len);
    write_le16(dest, 0);           // extra field length
    write_le16(dest, 0);           // file comment length
    write_le16(dest, 0);           // disk number start
    write_le16(dest, 0);           // internal file attrs
    write_le32(dest, 0);           // external file attrs
    write_le32(dest, (uint32_t)local_header_offset);
    fwrite(file_name, 1, file_name_len, dest);

    long central_dir_end = ftell(dest);
    uint32_t central_dir_size = (uint32_t)(central_dir_end - central_dir_offset);

    write_le32(dest, END_OF_CENTRAL_DIR_SIGNATURE);
    write_le16(dest, 0);  // disk number
    write_le16(dest, 0);  // disk start
    write_le16(dest, 1);  // number of entries on this disk
    write_le16(dest, 1);  // total entries
    write_le32(dest, central_dir_size);
    write_le32(dest, (uint32_t)central_dir_offset);
    write_le16(dest, 0);  // comment length

    free(file_name);
    fclose(source);
    fclose(dest);
    return EXIT_SUCCESS;
}

int main(int argc, char *argv[]) {
    if (argc < 3 || argc > 4) {
        usage(argv[0]);
        return EXIT_FAILURE;
    }

    const char *input_path = argv[1];
    const char *output_path = argv[2];
    int level = 6;

    if (argc == 4) {
        level = atoi(argv[3]);
    }

    if (level < 0) {
        level = 0;
    } else if (level > 9) {
        level = 9;
    }

    return compress_to_zip(input_path, output_path, level);
}
